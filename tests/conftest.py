import pytest


@pytest.fixture(autouse=True)
def isolated_environment(tmp_path, monkeypatch):
    """Every test gets a throwaway database and no real model key."""
    monkeypatch.setenv("SCOPELENS_AUDIT_DB", str(tmp_path / "audit.db"))
    monkeypatch.setenv("SCOPELENS_HMAC_SECRET", "test-secret")
    monkeypatch.setenv("SCOPELENS_JWT_SECRET", "test-jwt-secret-long-enough-for-hs256-32b")
    monkeypatch.setenv("SCOPELENS_ENV", "development")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'scopelens.db'}")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)


@pytest.fixture(autouse=True)
def clean_rate_limits():
    """The auth rate limiter is process-wide state; start every test clean."""
    from api.auth import reset_rate_limits

    reset_rate_limits()
    yield
    reset_rate_limits()
