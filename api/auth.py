"""Authentication: magic links, OAuth, JWT access tokens, rotating refresh tokens.

Three ways to sign in:

- **Magic link** - a 15-minute single-use token emailed to the address.
  Proves control of the mailbox; no password to store, leak, or reset.
- **OAuth** (Google, GitHub) - authorization-code flow. The ``state`` is
  stored server-side and checked on the way back, which is the CSRF guard.
- **Session** - a short-lived JWT access token (15 min) plus an opaque
  rotating refresh token (30 days) that is revoked when it is used and
  when the user signs out.

Only SHA-256 hashes of the opaque tokens are stored, so a database dump
does not hand out live sessions.

The access token lives in the browser's memory and the refresh token in
``localStorage``. The API is the security boundary; the browser-side
route guard is convenience only.
"""

import hashlib
import logging
import os
import secrets
import threading
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional
from urllib.parse import urlencode

import httpx
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from api.config import (
    access_token_ttl_seconds,
    api_base_url,
    frontend_url,
    is_production,
    jwt_secret,
    magic_link_ttl_seconds,
    oauth_client_id,
    oauth_client_secret,
    refresh_token_ttl_seconds,
)
from api.db import get_db
from api.db_models import MagicLink, OAuthState, RefreshToken, User, new_id
from api.models import (
    AuthProvidersResponse,
    LogoutRequest,
    MagicLinkAccepted,
    MagicLinkRequest,
    MagicLinkVerifyRequest,
    RefreshRequest,
    TokenResponse,
    UserResponse,
)

logger = logging.getLogger(__name__)

JWT_ALGORITHM = "HS256"
JWT_ISSUER = "scopelens"


class AuthError(Exception):
    """An authentication failure that maps onto an HTTP response."""

    def __init__(self, message: str, status_code: int = status.HTTP_401_UNAUTHORIZED) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


# --------------------------------------------------------------------------
# Token helpers
# --------------------------------------------------------------------------


def hash_token(token: str) -> str:
    """SHA-256 of an opaque token.

    A plain hash is right here and a slow KDF would be wrong: these tokens
    are 256 bits of cryptographic randomness, not user-chosen passwords, so
    there is nothing to brute-force.
    """
    return hashlib.sha256(token.encode()).hexdigest()


def create_access_token(user: User) -> tuple[str, int]:
    """Issue a signed access token. Returns the token and its lifetime."""
    ttl = access_token_ttl_seconds()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user.id,
        "email": user.email,
        "iss": JWT_ISSUER,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=ttl)).timestamp()),
    }
    token = jwt.encode(payload, jwt_secret(), algorithm=JWT_ALGORITHM)
    return token, ttl


def decode_access_token(token: str) -> dict:
    """Validate a signed access token and return its claims."""
    try:
        return jwt.decode(
            token,
            jwt_secret(),
            algorithms=[JWT_ALGORITHM],
            issuer=JWT_ISSUER,
            options={"require": ["exp", "sub", "iss"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise AuthError("Access token expired") from exc
    except jwt.InvalidTokenError as exc:
        raise AuthError("Invalid access token") from exc


# --------------------------------------------------------------------------
# Rate limiting
# --------------------------------------------------------------------------


class _RateLimiter:
    """Sliding-window limiter kept in process memory.

    ScopeLens runs as a single API process, so an in-process bucket is
    enough to blunt credential stuffing and mailbox spam. A multi-instance
    deployment would need a shared store for the limit to hold across
    instances.

    The window slides rather than resetting on a fixed boundary: a caller
    that sends its whole allowance just before the boundary would otherwise
    get a fresh allowance immediately after it.
    """

    def __init__(self, limit: int, window_seconds: int) -> None:
        self._limit = limit
        self._window = window_seconds
        self._buckets: Dict[str, List[float]] = {}
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self._window
        with self._lock:
            hits = [stamp for stamp in self._buckets.get(key, []) if stamp > cutoff]
            if len(hits) >= self._limit:
                self._buckets[key] = hits
                return False
            hits.append(now)
            self._buckets[key] = hits
            return True

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


_LIMITERS = {
    # Per caller address: a broad brake on abuse. Generous, because a whole
    # office can share one address.
    "magic_link_request": _RateLimiter(limit=20, window_seconds=60),
    # Per mailbox: stops one address being flooded with sign-in links.
    "magic_link_address": _RateLimiter(limit=5, window_seconds=60),
    "magic_link_verify": _RateLimiter(limit=20, window_seconds=60),
    "oauth_start": _RateLimiter(limit=10, window_seconds=60),
    "refresh": _RateLimiter(limit=30, window_seconds=60),
}


def reset_rate_limits() -> None:
    """Clear every bucket. Used by tests to stay independent."""
    for limiter in _LIMITERS.values():
        limiter.reset()


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _rate_limit(bucket: str, request: Request, subject: str = "") -> None:
    key = f"{bucket}:{_client_ip(request)}"
    if subject:
        key = f"{key}:{subject}"
    if not _LIMITERS[bucket].allow(key):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many attempts. Try again in a minute.",
        )


# --------------------------------------------------------------------------
# Magic links
# --------------------------------------------------------------------------


def _iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _iso_in(seconds: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(seconds=seconds)).isoformat()


def _is_expired(timestamp: str) -> bool:
    try:
        moment = datetime.fromisoformat(timestamp)
    except (TypeError, ValueError):
        return True
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment <= datetime.now(timezone.utc)


def create_magic_link(session: Session, email: str) -> str:
    """Store a single-use magic link and return the raw token.

    Only the hash is persisted, so the raw token exists solely in the
    delivery email (and in the response outside production).
    """
    raw = secrets.token_urlsafe(32)
    session.add(
        MagicLink(
            id=new_id(),
            email=email,
            token_hash=hash_token(raw),
            expires_at=_iso_in(magic_link_ttl_seconds()),
            created_at=_iso_now(),
        )
    )
    return raw


def _consume_magic_link(session: Session, raw: str) -> User:
    """Redeem a magic link, creating the account on first use."""
    record = session.execute(
        select(MagicLink).where(MagicLink.token_hash == hash_token(raw))
    ).scalar_one_or_none()
    if record is None:
        raise AuthError("This sign-in link is invalid or has expired", status.HTTP_400_BAD_REQUEST)
    if record.used_at is not None:
        raise AuthError("This sign-in link has already been used", status.HTTP_400_BAD_REQUEST)
    if _is_expired(record.expires_at):
        raise AuthError("This sign-in link is invalid or has expired", status.HTTP_400_BAD_REQUEST)

    record.used_at = _iso_now()
    user = session.execute(select(User).where(User.email == record.email)).scalar_one_or_none()
    if user is None:
        user = User(
            id=new_id(),
            email=record.email,
            email_verified=True,
            provider="magic_link",
            display_name=None,
            created_at=_iso_now(),
            updated_at=_iso_now(),
        )
        session.add(user)
    else:
        user.email_verified = True
        user.updated_at = _iso_now()
    return user


def _resend_endpoint() -> str:
    """Where the sign-in email is posted.

    Resend's own API lives at ``https://api.resend.com/emails``. A hosted
    relay (the Antideploy email service, for example) hands out its own base
    URL in ``RESEND_API_URL`` / ``RESEND_BASE_URL``; the key that comes with
    it belongs to that relay, not to Resend.
    """
    base = (
        os.getenv("RESEND_API_URL")
        or os.getenv("RESEND_BASE_URL")
        or "https://api.resend.com"
    ).strip().rstrip("/")
    if base.endswith("/emails"):
        return base
    return f"{base}/emails"


def _from_address() -> str:
    """The sender address: ours if it is set, otherwise the provider's."""
    return (
        os.getenv("SCOPELENS_FROM_EMAIL", "").strip()
        or os.getenv("EMAIL_FROM", "").strip()
        or "ScopeLens <noreply@scopelens.app>"
    )


def _deliver_magic_link(email: str, token: str) -> None:
    """Send the sign-in link.

    Outside production the link is returned in the response and logged, so
    the flow works with no mail provider configured at all. With
    ``RESEND_API_KEY`` set it is emailed through Resend or through the
    configured relay.
    """
    link = f"{frontend_url()}/login?{urlencode({'token': token})}"
    api_key = os.getenv("RESEND_API_KEY", "").strip()
    if not api_key:
        logger.warning("Magic link for %s (no mail provider configured): %s", email, link)
        return
    try:
        response = httpx.post(
            _resend_endpoint(),
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "from": _from_address(),
                "to": [email],
                "subject": "Your ScopeLens sign-in link",
                "text": f"Sign in to ScopeLens: {link}\n\nThis link expires in 15 minutes.",
            },
            timeout=10.0,
        )
        if response.status_code >= 400:
            logger.error("Magic link delivery failed (%s): %s", response.status_code, response.text)
    except httpx.HTTPError:
        logger.exception("Could not send the magic link email")


# --------------------------------------------------------------------------
# Refresh tokens
# --------------------------------------------------------------------------


def _issue_refresh_token(session: Session, user_id: str) -> str:
    raw = secrets.token_urlsafe(48)
    session.add(
        RefreshToken(
            id=new_id(),
            user_id=user_id,
            token_hash=hash_token(raw),
            expires_at=_iso_in(refresh_token_ttl_seconds()),
            revoked_at=None,
            created_at=_iso_now(),
        )
    )
    return raw


def _rotate_refresh_token(session: Session, raw: str) -> tuple[User, str]:
    """Validate a refresh token, revoke it, and issue its replacement.

    Rotation means a stolen refresh token is only usable once: the first
    use burns it, and the legitimate client's next refresh produces a
    different token.
    """
    record = session.execute(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw))
    ).scalar_one_or_none()
    if record is None:
        raise AuthError("Invalid refresh token")
    if record.revoked_at is not None:
        raise AuthError("This session has been signed out")
    if _is_expired(record.expires_at):
        raise AuthError("This session has expired. Please sign in again.")

    user = session.get(User, record.user_id)
    if user is None:
        raise AuthError("Invalid refresh token")

    record.revoked_at = _iso_now()
    return user, _issue_refresh_token(session, user.id)


def _revoke_refresh_token(session: Session, raw: str) -> None:
    record = session.execute(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw))
    ).scalar_one_or_none()
    if record is not None and record.revoked_at is None:
        record.revoked_at = _iso_now()


# --------------------------------------------------------------------------
# OAuth
# --------------------------------------------------------------------------


@dataclass(frozen=True)
class OAuthProvider:
    """The endpoints and scope for one identity provider."""

    name: str
    label: str
    authorize_url: str
    token_url: str
    profile_url: str
    scope: str
    # Some providers need an extra parameter to return a usable scope set.
    extra_authorize_params: Dict[str, str] = field(default_factory=dict)


PROVIDERS: Dict[str, OAuthProvider] = {
    "google": OAuthProvider(
        name="google",
        label="Google",
        authorize_url="https://accounts.google.com/o/oauth2/v2/auth",
        token_url="https://oauth2.googleapis.com/token",
        profile_url="https://openidconnect.googleapis.com/v1/userinfo",
        scope="openid email profile",
    ),
    "github": OAuthProvider(
        name="github",
        label="GitHub",
        authorize_url="https://github.com/login/oauth/authorize",
        token_url="https://github.com/login/oauth/access_token",
        profile_url="https://api.github.com/user",
        scope="read:user user:email",
    ),
}


def _provider(name: str) -> OAuthProvider:
    provider = PROVIDERS.get(name.lower())
    if provider is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown sign-in provider")
    return provider


def _oauth_redirect_uri(provider: str) -> str:
    """The URI registered with the provider; it must match exactly."""
    return f"{api_base_url()}/auth/oauth/{provider}/callback"


def _wants_browser_redirect(request: Request) -> bool:
    """True when the caller is a browser navigating, not an API client.

    A browser navigation accepts ``text/html``; an API client (or a test)
    does not. The browser is sent back to the frontend with the tokens in
    the URL fragment, which browsers never send back to a server.
    """
    return "text/html" in request.headers.get("accept", "").lower()


def _create_oauth_state(session: Session, provider: str) -> str:
    """Record a CSRF state value for one authorization attempt."""
    raw = secrets.token_urlsafe(32)
    session.add(
        OAuthState(
            id=new_id(),
            state=raw,
            provider=provider,
            expires_at=_iso_in(600),
            used_at=None,
            created_at=_iso_now(),
        )
    )
    return raw


def _consume_oauth_state(session: Session, provider: str, state: str) -> OAuthState:
    """Validate and burn the state value. Raises on mismatch or reuse."""
    record = session.execute(select(OAuthState).where(OAuthState.state == state)).scalar_one_or_none()
    if record is None or record.provider != provider:
        raise AuthError("Invalid sign-in state", status.HTTP_400_BAD_REQUEST)
    if record.used_at is not None:
        raise AuthError("This sign-in attempt was already completed", status.HTTP_400_BAD_REQUEST)
    if _is_expired(record.expires_at):
        raise AuthError("This sign-in attempt expired. Please try again.", status.HTTP_400_BAD_REQUEST)
    record.used_at = _iso_now()
    return record


def _exchange_code(provider: OAuthProvider, code: str, state: str) -> str:
    """Swap an authorization code for a provider access token."""
    client_id = oauth_client_id(provider.name)
    client_secret = oauth_client_secret(provider.name)
    if not client_id or not client_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"{provider.label} sign-in is not configured on this deployment",
        )
    response = httpx.post(
        provider.token_url,
        data={
            "client_id": client_id,
            "client_secret": client_secret,
            "code": code,
            "redirect_uri": _oauth_redirect_uri(provider.name),
            "grant_type": "authorization_code",
        },
        headers={"Accept": "application/json"},
        timeout=15.0,
    )
    response.raise_for_status()
    payload = response.json()
    token = payload.get("access_token") if isinstance(payload, dict) else None
    if not token:
        raise AuthError("The sign-in provider did not return an access token", status.HTTP_502_BAD_GATEWAY)
    return str(token)


def _fetch_profile(provider: OAuthProvider, access_token: str) -> tuple[str, str, Optional[str]]:
    """Read the signed-in identity from the provider.

    Returns ``(email, provider_id, display_name)``.
    """
    response = httpx.get(
        provider.profile_url,
        headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
        timeout=15.0,
    )
    response.raise_for_status()
    payload = response.json()
    if not isinstance(payload, dict):
        raise AuthError("The sign-in provider returned an unexpected response", status.HTTP_502_BAD_GATEWAY)

    if provider.name == "google":
        email = str(payload.get("email") or "")
        provider_id = str(payload.get("sub") or "")
        display_name = payload.get("name")
    else:
        email = str(payload.get("email") or "")
        provider_id = str(payload.get("id") or "")
        display_name = payload.get("name") or payload.get("login")

    email = email.strip().lower()
    if not email:
        # GitHub hides the address unless the scope is granted; ask again
        # through the dedicated endpoint before giving up.
        if provider.name == "github":
            emails = httpx.get(
                "https://api.github.com/user/emails",
                headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
                timeout=15.0,
            )
            if emails.status_code == status.HTTP_200_OK:
                for entry in emails.json():
                    if isinstance(entry, dict) and entry.get("primary") and entry.get("verified"):
                        email = str(entry.get("email") or "").strip().lower()
                        break
        if not email:
            raise AuthError(
                f"{provider.label} did not share a usable email address",
                status.HTTP_502_BAD_GATEWAY,
            )
    return email, provider_id, str(display_name) if display_name else None


def _upsert_oauth_user(session: Session, email: str, provider: str, provider_id: str, display_name: Optional[str]) -> User:
    """Find or create the account behind an OAuth identity."""
    user = session.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if user is None:
        user = User(
            id=new_id(),
            email=email,
            email_verified=True,
            provider=provider,
            provider_id=provider_id,
            display_name=display_name,
            created_at=_iso_now(),
            updated_at=_iso_now(),
        )
        session.add(user)
        return user

    # Same address, new provider: link the identity rather than making a
    # second account for the same human.
    if user.provider != provider:
        user.provider = provider
        user.provider_id = provider_id
    elif not user.provider_id:
        user.provider_id = provider_id
    if display_name and not user.display_name:
        user.display_name = display_name
    user.email_verified = True
    user.updated_at = _iso_now()
    return user


# --------------------------------------------------------------------------
# Dependencies
# --------------------------------------------------------------------------

_bearer = HTTPBearer(auto_error=False)


def require_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    session: Session = Depends(get_db),
) -> User:
    """Resolve the signed-in user from the bearer token."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sign in to continue",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        claims = decode_access_token(credentials.credentials)
    except AuthError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message,
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user = session.get(User, claims["sub"])
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This account no longer exists",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def _user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        email=user.email,
        email_verified=bool(user.email_verified),
        display_name=user.display_name,
        provider=user.provider,
    )


# --------------------------------------------------------------------------
# Routes
# --------------------------------------------------------------------------

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/providers", response_model=AuthProvidersResponse)
def list_providers() -> AuthProvidersResponse:
    """Report which sign-in methods this deployment has configured.

    The frontend uses this to hide buttons that would fail, instead of
    letting a user click into a 503.
    """
    return AuthProvidersResponse(
        magic_link=bool(os.getenv("RESEND_API_KEY", "").strip()) or not is_production(),
        oauth={
            name: bool(oauth_client_id(name) and oauth_client_secret(name)) for name in PROVIDERS
        },
    )


@router.post("/magic-link/request", response_model=MagicLinkAccepted, status_code=status.HTTP_202_ACCEPTED)
def request_magic_link(payload: MagicLinkRequest, request: Request, session: Session = Depends(get_db)) -> MagicLinkAccepted:
    """Send a sign-in link.

    Always 202 with the same body, whether or not the address is already
    registered: a caller must not be able to enumerate accounts.
    """
    _rate_limit("magic_link_request", request)
    _rate_limit("magic_link_address", request, subject=payload.email)
    raw = create_magic_link(session, payload.email)
    session.commit()
    _deliver_magic_link(payload.email, raw)

    debug_link = None
    if not is_production():
        debug_link = f"{frontend_url()}/login?{urlencode({'token': raw})}"
    return MagicLinkAccepted(
        status="sent",
        expires_in=magic_link_ttl_seconds(),
        debug_link=debug_link,
    )


@router.post("/magic-link/verify", response_model=TokenResponse)
def verify_magic_link(payload: MagicLinkVerifyRequest, request: Request, session: Session = Depends(get_db)) -> TokenResponse:
    """Redeem a magic link and open a session."""
    _rate_limit("magic_link_verify", request)
    try:
        user = _consume_magic_link(session, payload.token)
    except AuthError as exc:
        session.rollback()
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    refresh_token = _issue_refresh_token(session, user.id)
    session.commit()
    access_token, expires_in = create_access_token(user)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=expires_in,
        user=_user_response(user),
    )


@router.get("/oauth/{provider}")
def oauth_start(provider: str, request: Request, session: Session = Depends(get_db)) -> RedirectResponse:
    """Redirect the browser to the provider's consent screen."""
    spec = _provider(provider)
    if not oauth_client_id(spec.name) or not oauth_client_secret(spec.name):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"{spec.label} sign-in is not configured on this deployment",
        )
    _rate_limit("oauth_start", request)
    state = _create_oauth_state(session, spec.name)
    session.commit()

    params = {
        "client_id": oauth_client_id(spec.name) or "",
        "redirect_uri": _oauth_redirect_uri(spec.name),
        "response_type": "code",
        "scope": spec.scope,
        "state": state,
        **spec.extra_authorize_params,
    }
    return RedirectResponse(
        f"{spec.authorize_url}?{urlencode(params)}",
        status_code=status.HTTP_302_FOUND,
    )


@router.get("/oauth/{provider}/callback", response_model=TokenResponse)
def oauth_callback(
    provider: str,
    request: Request,
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
    session: Session = Depends(get_db),
):
    """Complete the OAuth round trip and open a session.

    A browser navigation is sent back to the frontend with the tokens in
    the URL fragment; an API client gets the session as JSON.
    """
    spec = _provider(provider)
    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{spec.label} sign-in was cancelled or denied",
        )
    if not code or not state:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The sign-in response was incomplete",
        )
    try:
        _consume_oauth_state(session, spec.name, state)
    except AuthError as exc:
        session.rollback()
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    try:
        provider_token = _exchange_code(spec, code, state)
        email, provider_id, display_name = _fetch_profile(spec, provider_token)
    except httpx.HTTPError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not reach the sign-in provider. Please try again.",
        ) from exc

    user = _upsert_oauth_user(session, email, spec.name, provider_id, display_name)
    refresh_token = _issue_refresh_token(session, user.id)
    session.commit()
    access_token, expires_in = create_access_token(user)
    tokens = TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=expires_in,
        user=_user_response(user),
    )

    if _wants_browser_redirect(request):
        fragment = urlencode(
            {
                "access_token": tokens.access_token,
                "refresh_token": tokens.refresh_token,
                "expires_in": str(tokens.expires_in),
            }
        )
        return RedirectResponse(
            f"{frontend_url()}/auth/callback#{fragment}",
            status_code=status.HTTP_302_FOUND,
        )
    return tokens


@router.post("/refresh", response_model=TokenResponse)
def refresh_session(payload: RefreshRequest, request: Request, session: Session = Depends(get_db)) -> TokenResponse:
    """Rotate a refresh token into a new session pair."""
    _rate_limit("refresh", request)
    try:
        user, refresh_token = _rotate_refresh_token(session, payload.refresh_token)
    except AuthError as exc:
        session.rollback()
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    session.commit()
    access_token, expires_in = create_access_token(user)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=expires_in,
        user=_user_response(user),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: LogoutRequest, session: Session = Depends(get_db)) -> None:
    """Revoke a refresh token.

    Idempotent: signing out twice, or signing out with a token that was
    never issued, is not an error.
    """
    _revoke_refresh_token(session, payload.refresh_token)
    session.commit()


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(require_user)) -> UserResponse:
    """Return the signed-in user."""
    return _user_response(user)
