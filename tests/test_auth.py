"""Authentication: magic links, OAuth state, token rotation and revocation."""

import hashlib
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from api.auth import reset_rate_limits
from api.db import session_scope
from api.db_models import MagicLink, OAuthState, RefreshToken, User
from api.main import app

EMAIL = "owner@example.com"


@pytest.fixture(autouse=True)
def clear_rate_limits():
    reset_rate_limits()
    yield
    reset_rate_limits()


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def _request_link(client, email=EMAIL):
    """Ask for a magic link and return the raw token from the debug link."""
    response = client.post("/auth/magic-link/request", json={"email": email})
    assert response.status_code == 202
    debug_link = response.json()["debug_link"]
    query = parse_qs(urlparse(debug_link).query)
    return query["token"][0]


def _sign_in(client, email=EMAIL):
    """Sign in with a magic link and return the token payload."""
    token = _request_link(client, email)
    response = client.post("/auth/magic-link/verify", json={"token": token})
    assert response.status_code == 200
    return response.json()


# ---------------------------------------------------------------------------
# Magic link
# ---------------------------------------------------------------------------


class TestMagicLink:
    def test_request_returns_202(self, client):
        response = client.post("/auth/magic-link/request", json={"email": EMAIL})
        assert response.status_code == 202
        assert response.json()["status"] == "sent"

    def test_request_does_not_enumerate_accounts(self, client):
        """A known and an unknown address must look identical."""
        _sign_in(client)
        known = client.post("/auth/magic-link/request", json={"email": EMAIL})
        unknown = client.post("/auth/magic-link/request", json={"email": "nobody@example.com"})

        assert known.status_code == unknown.status_code == 202
        assert known.json().keys() == unknown.json().keys()
        assert known.json()["status"] == unknown.json()["status"]
        assert known.json()["expires_in"] == unknown.json()["expires_in"]

    def test_verify_issues_a_session(self, client):
        payload = _sign_in(client)
        assert payload["access_token"]
        assert payload["refresh_token"]
        assert payload["user"]["email"] == EMAIL
        assert payload["user"]["email_verified"] is True

    def test_link_is_single_use(self, client):
        token = _request_link(client)
        assert client.post("/auth/magic-link/verify", json={"token": token}).status_code == 200
        second = client.post("/auth/magic-link/verify", json={"token": token})
        assert second.status_code == 400

    def test_expired_link_is_rejected(self, client):
        token = _request_link(client)
        with session_scope() as session:
            record = session.execute(select(MagicLink)).scalar_one()
            record.expires_at = "2000-01-01T00:00:00+00:00"

        response = client.post("/auth/magic-link/verify", json={"token": token})
        assert response.status_code == 400

    def test_unknown_token_is_rejected(self, client):
        response = client.post("/auth/magic-link/verify", json={"token": "not-a-real-token"})
        assert response.status_code == 400

    def test_malformed_email_is_rejected(self, client):
        response = client.post("/auth/magic-link/request", json={"email": "not-an-email"})
        assert response.status_code == 422

    def test_the_raw_token_is_never_stored(self, client):
        token = _request_link(client)
        with session_scope() as session:
            record = session.execute(select(MagicLink)).scalar_one()
            assert record.token_hash != token
            assert record.token_hash == hashlib.sha256(token.encode()).hexdigest()


# ---------------------------------------------------------------------------
# Access tokens
# ---------------------------------------------------------------------------


class TestAccessToken:
    def test_me_returns_the_signed_in_user(self, client):
        payload = _sign_in(client)
        response = client.get("/auth/me", headers={"Authorization": f"Bearer {payload['access_token']}"})
        assert response.status_code == 200
        assert response.json()["email"] == EMAIL

    def test_me_requires_a_token(self, client):
        response = client.get("/auth/me")
        assert response.status_code == 401

    def test_me_rejects_a_forged_token(self, client):
        payload = _sign_in(client)
        forged = payload["access_token"][:-1] + ("a" if payload["access_token"][-1] != "a" else "b")
        response = client.get("/auth/me", headers={"Authorization": f"Bearer {forged}"})
        assert response.status_code == 401

    def test_me_rejects_a_token_signed_with_another_key(self, client, monkeypatch):
        import jwt

        from api.config import jwt_secret

        other_key = "a-different-secret-of-at-least-32-bytes"
        forged = jwt.encode(
            {"sub": "someone", "iss": "scopelens", "exp": 9999999999},
            other_key,
            algorithm="HS256",
        )
        assert jwt_secret() != other_key
        response = client.get("/auth/me", headers={"Authorization": f"Bearer {forged}"})
        assert response.status_code == 401

    def test_the_token_carries_the_expected_claims(self, client):
        import jwt

        payload = _sign_in(client)
        claims = jwt.decode(payload["access_token"], options={"verify_signature": False})
        assert claims["sub"] == payload["user"]["id"]
        assert claims["email"] == EMAIL
        assert claims["iss"] == "scopelens"
        assert claims["exp"] > claims["iat"]

    def test_an_expired_token_is_rejected(self, client, monkeypatch):
        import jwt

        from api.config import jwt_secret

        payload = _sign_in(client)
        expired = jwt.encode(
            {
                "sub": payload["user"]["id"],
                "email": EMAIL,
                "iss": "scopelens",
                "iat": 1,
                "exp": 2,
            },
            jwt_secret(),
            algorithm="HS256",
        )
        response = client.get("/auth/me", headers={"Authorization": f"Bearer {expired}"})
        assert response.status_code == 401


# ---------------------------------------------------------------------------
# Refresh rotation and revocation
# ---------------------------------------------------------------------------


class TestRefresh:
    def test_refresh_returns_a_new_pair(self, client):
        payload = _sign_in(client)
        response = client.post("/auth/refresh", json={"refresh_token": payload["refresh_token"]})
        assert response.status_code == 200
        rotated = response.json()
        assert rotated["access_token"]
        assert rotated["refresh_token"] != payload["refresh_token"]

    def test_the_old_refresh_token_stops_working(self, client):
        payload = _sign_in(client)
        assert client.post("/auth/refresh", json={"refresh_token": payload["refresh_token"]}).status_code == 200
        replay = client.post("/auth/refresh", json={"refresh_token": payload["refresh_token"]})
        assert replay.status_code == 401

    def test_logout_revokes_the_refresh_token(self, client):
        payload = _sign_in(client)
        assert client.post("/auth/logout", json={"refresh_token": payload["refresh_token"]}).status_code == 204
        response = client.post("/auth/refresh", json={"refresh_token": payload["refresh_token"]})
        assert response.status_code == 401

    def test_logout_is_idempotent(self, client):
        payload = _sign_in(client)
        assert client.post("/auth/logout", json={"refresh_token": payload["refresh_token"]}).status_code == 204
        assert client.post("/auth/logout", json={"refresh_token": payload["refresh_token"]}).status_code == 204

    def test_an_unknown_refresh_token_is_rejected(self, client):
        response = client.post("/auth/refresh", json={"refresh_token": "not-a-real-token"})
        assert response.status_code == 401

    def test_the_raw_refresh_token_is_never_stored(self, client):
        payload = _sign_in(client)
        with session_scope() as session:
            record = session.execute(select(RefreshToken)).scalar_one()
            assert record.token_hash != payload["refresh_token"]
            assert record.token_hash == hashlib.sha256(payload["refresh_token"].encode()).hexdigest()


# ---------------------------------------------------------------------------
# OAuth
# ---------------------------------------------------------------------------


@pytest.fixture
def google_configured(monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-client-id")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "test-client-secret")


@pytest.fixture
def stub_google(monkeypatch):
    """Replace the two provider calls with deterministic stand-ins."""

    def fake_exchange(provider, code, state):
        assert code == "auth-code"
        return "provider-access-token"

    def fake_profile(provider, access_token):
        assert access_token == "provider-access-token"
        return "oauth@example.com", "google-123", "OAuth User"

    monkeypatch.setattr("api.auth._exchange_code", fake_exchange)
    monkeypatch.setattr("api.auth._fetch_profile", fake_profile)


class TestOAuth:
    def test_unconfigured_provider_returns_503(self, client):
        response = client.get("/auth/oauth/google", follow_redirects=False)
        assert response.status_code == 503

    def test_unknown_provider_returns_404(self, client):
        response = client.get("/auth/oauth/myspace", follow_redirects=False)
        assert response.status_code == 404

    def test_start_redirects_to_the_provider_and_records_state(self, client, google_configured):
        response = client.get("/auth/oauth/google", follow_redirects=False)
        assert response.status_code == 302

        location = response.headers["location"]
        assert location.startswith("https://accounts.google.com/o/oauth2/v2/auth")
        query = parse_qs(urlparse(location).query)
        assert query["client_id"] == ["test-client-id"]
        assert query["response_type"] == ["code"]
        assert query["state"][0]

        with session_scope() as session:
            record = session.execute(select(OAuthState)).scalar_one()
            assert record.state == query["state"][0]
            assert record.provider == "google"
            assert record.used_at is None

    def test_callback_creates_the_user(self, client, google_configured, stub_google):
        start = client.get("/auth/oauth/google", follow_redirects=False)
        state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]

        response = client.get(
            "/auth/oauth/google/callback",
            params={"code": "auth-code", "state": state},
        )
        assert response.status_code == 200
        payload = response.json()
        assert payload["user"]["email"] == "oauth@example.com"
        assert payload["user"]["provider"] == "google"
        assert payload["access_token"]

    def test_callback_rejects_an_unknown_state(self, client, google_configured, stub_google):
        response = client.get(
            "/auth/oauth/google/callback",
            params={"code": "auth-code", "state": "never-issued"},
        )
        assert response.status_code == 400

    def test_callback_rejects_a_replayed_state(self, client, google_configured, stub_google):
        start = client.get("/auth/oauth/google", follow_redirects=False)
        state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
        params = {"code": "auth-code", "state": state}

        assert client.get("/auth/oauth/google/callback", params=params).status_code == 200
        replay = client.get("/auth/oauth/google/callback", params=params)
        assert replay.status_code == 400

    def test_callback_rejects_a_state_from_another_provider(self, client, google_configured, stub_google):
        start = client.get("/auth/oauth/google", follow_redirects=False)
        state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]

        response = client.get(
            "/auth/oauth/github/callback",
            params={"code": "auth-code", "state": state},
        )
        assert response.status_code == 400

    def test_callback_requires_a_code(self, client, google_configured):
        response = client.get("/auth/oauth/google/callback", params={"state": "whatever"})
        assert response.status_code == 400

    def test_callback_reports_a_denied_consent(self, client, google_configured):
        response = client.get("/auth/oauth/google/callback", params={"error": "access_denied"})
        assert response.status_code == 400

    def test_the_same_email_maps_to_one_account(self, client, google_configured, stub_google):
        start = client.get("/auth/oauth/google", follow_redirects=False)
        state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
        client.get("/auth/oauth/google/callback", params={"code": "auth-code", "state": state})

        with session_scope() as session:
            assert len(session.execute(select(User)).scalars().all()) == 1

    def test_a_browser_is_sent_back_to_the_frontend(self, client, google_configured, stub_google):
        start = client.get("/auth/oauth/google", follow_redirects=False)
        state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]

        response = client.get(
            "/auth/oauth/google/callback",
            params={"code": "auth-code", "state": state},
            headers={"Accept": "text/html,application/xhtml+xml"},
            follow_redirects=False,
        )
        assert response.status_code == 302

        location = response.headers["location"]
        assert location.startswith("http://localhost:3000/auth/callback#")
        fragment = parse_qs(urlparse(location).fragment)
        assert fragment["access_token"][0]
        assert fragment["refresh_token"][0]


# ---------------------------------------------------------------------------
# Configuration and abuse
# ---------------------------------------------------------------------------


class TestAuthConfiguration:
    def test_a_missing_jwt_secret_is_refused_in_production(self, monkeypatch):
        from api.config import jwt_secret

        monkeypatch.setenv("SCOPELENS_ENV", "production")
        monkeypatch.delenv("SCOPELENS_JWT_SECRET", raising=False)
        with pytest.raises(RuntimeError):
            jwt_secret()

    def test_a_short_jwt_secret_is_refused_in_production(self, monkeypatch):
        from api.config import jwt_secret

        monkeypatch.setenv("SCOPELENS_ENV", "production")
        monkeypatch.setenv("SCOPELENS_JWT_SECRET", "too-short")
        with pytest.raises(RuntimeError):
            jwt_secret()

    def test_providers_reports_the_configuration(self, client, google_configured):
        payload = client.get("/auth/providers").json()
        assert payload["magic_link"] is True
        assert payload["oauth"]["google"] is True
        assert payload["oauth"]["github"] is False

    def test_magic_link_requests_are_rate_limited(self, client):
        statuses = [
            client.post("/auth/magic-link/request", json={"email": "same@example.com"}).status_code
            for _ in range(8)
        ]
        assert 429 in statuses

    def test_the_limit_is_per_address(self, client):
        """One noisy address must not lock out everyone else."""
        for _ in range(7):
            client.post("/auth/magic-link/request", json={"email": "noisy@example.com"})
        other = client.post("/auth/magic-link/request", json={"email": "quiet@example.com"})
        assert other.status_code == 202
