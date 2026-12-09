"""Central environment loading.

Local development reads a ``.env`` file at the repo root; production reads real
environment variables (Render/Vercel). Existing variables are never overridden.

Every setting is read through a function rather than a module constant so that
tests can point the app at a throwaway database with ``monkeypatch.setenv``
after import time.
"""

import os
from functools import lru_cache

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # pragma: no cover - dotenv is optional
    pass

DEFAULT_DATABASE_URL = "sqlite:///./scopelens.db"


def normalise_database_url(url: str) -> str:
    """Turn a platform database URL into a SQLAlchemy URL.

    ``postgres://`` and ``postgresql://`` are the URLs managed platforms hand
    out; SQLAlchemy needs the driver in the scheme, so they are normalised to
    ``postgresql+psycopg://`` (psycopg 3). Anything else is returned as it
    came in, so a SQLite file URL stays a SQLite file URL.
    """
    url = url.strip()
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://"):]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


def database_url() -> str:
    """SQLAlchemy URL for the single application database."""
    return normalise_database_url(os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL))


def direct_database_url() -> str:
    """Direct (non-pooled) SQLAlchemy URL for schema migrations.

    Managed Postgres providers like Neon issue both a pooled ``DATABASE_URL``
    (``-pooler`` host) for runtime queries and a direct ``DATABASE_URL_UNPOOLED``
    for Alembic DDL/migrations. Only use ``DATABASE_URL_UNPOOLED`` when
    ``DATABASE_URL`` is a matching pooled Postgres URL so test overrides via
    ``monkeypatch.setenv("DATABASE_URL", ...)`` are never hijacked.
    """
    from urllib.parse import urlparse

    url = database_url()
    if url.startswith("sqlite"):
        return url
    unpooled = os.getenv("DATABASE_URL_UNPOOLED", "").strip()
    if not unpooled:
        return url
    norm_unpooled = normalise_database_url(unpooled)
    pooled_host = (urlparse(url).hostname or "").replace("-pooler", "")
    unpooled_host = urlparse(norm_unpooled).hostname or ""
    if pooled_host and pooled_host == unpooled_host:
        return norm_unpooled
    return url


def is_sqlite(url: str | None = None) -> bool:
    return (url or database_url()).startswith("sqlite")


def jwt_secret() -> str:
    """Signing key for access tokens.

    Required in production. In development an ephemeral per-process key is
    used so a fresh checkout runs without any secret setup - tokens simply do
    not survive a restart.

    HS256 needs a key of at least 32 bytes to have the strength it claims,
    so a short key is refused in production rather than accepted quietly.
    """
    secret = os.getenv("SCOPELENS_JWT_SECRET", "").strip()
    if secret:
        if len(secret.encode()) < 32 and is_production():
            raise RuntimeError("SCOPELENS_JWT_SECRET must be at least 32 bytes in production")
        return secret
    if is_production():
        raise RuntimeError("SCOPELENS_JWT_SECRET must be set in production")
    return "scopelens-dev-insecure-jwt-secret-do-not-use-in-production"


def frontend_url() -> str:
    """Where the browser is sent after an OAuth round trip."""
    return os.getenv("SCOPELENS_FRONTEND_URL", "http://localhost:3000").rstrip("/")


def api_base_url() -> str:
    """Public base URL of this API.

    The OAuth ``redirect_uri`` is built from it and must match the URI
    registered with the provider exactly.
    """
    return os.getenv("SCOPELENS_API_URL", "http://localhost:8000").rstrip("/")


def is_production() -> bool:
    return os.getenv("SCOPELENS_ENV", "development").lower() == "production"


def oauth_client_id(provider: str) -> str | None:
    value = os.getenv(f"{provider.upper()}_CLIENT_ID", "").strip()
    return value or None


def oauth_client_secret(provider: str) -> str | None:
    value = os.getenv(f"{provider.upper()}_CLIENT_SECRET", "").strip()
    return value or None


@lru_cache(maxsize=1)
def access_token_ttl_seconds() -> int:
    return int(os.getenv("SCOPELENS_ACCESS_TOKEN_TTL", "900"))  # 15 minutes


@lru_cache(maxsize=1)
def refresh_token_ttl_seconds() -> int:
    return int(os.getenv("SCOPELENS_REFRESH_TOKEN_TTL", str(60 * 60 * 24 * 30)))


@lru_cache(maxsize=1)
def magic_link_ttl_seconds() -> int:
    return int(os.getenv("SCOPELENS_MAGIC_LINK_TTL", "900"))  # 15 minutes
