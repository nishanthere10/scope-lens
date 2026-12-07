import pytest


@pytest.fixture(autouse=True)
def isolated_environment(tmp_path, monkeypatch):
    """Every test gets a throwaway audit DB and no real model key."""
    monkeypatch.setenv("SCOPELENS_AUDIT_DB", str(tmp_path / "audit.db"))
    monkeypatch.setenv("SCOPELENS_HMAC_SECRET", "test-secret")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
