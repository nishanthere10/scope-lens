"""Entrypoint for hosts that expect an ASGI application at the project root.

The application itself lives in ``api/main.py``. This shim exists so a
platform that looks for ``main.py`` at the root (``uvicorn main:app``, or
``python main.py``) finds the app without being told the module path.
"""

import os

from api.main import app

__all__ = ["app"]


if __name__ == "__main__":  # pragma: no cover - container entry point
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
