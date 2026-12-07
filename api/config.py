"""Central environment loading.

Local development reads a ``.env`` file at the repo root; production reads real
environment variables (Render/Vercel). Existing variables are never overridden.
"""

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # pragma: no cover - dotenv is optional
    pass
