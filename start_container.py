"""Container supervisor that runs the FastAPI API and Next.js server together."""

from __future__ import annotations

import os
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = ROOT_DIR / "frontend"
API_HOST = "127.0.0.1"
API_PORT = "8000"


def wait_for_api(proc: subprocess.Popen[bytes], timeout_seconds: float = 25.0) -> None:
    """Wait briefly for FastAPI's health endpoint before binding the public port."""
    deadline = time.monotonic() + timeout_seconds
    url = f"http://{API_HOST}:{API_PORT}/health"
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            raise RuntimeError(f"API process exited early with code {proc.returncode}")
        try:
            with urllib.request.urlopen(url, timeout=1.0) as response:
                if response.status == 200:
                    return
        except (urllib.error.URLError, TimeoutError, OSError):
            pass
        time.sleep(0.25)


def terminate_process(proc: subprocess.Popen[bytes] | None) -> None:
    """Stop a child process cleanly, escalating to SIGKILL if needed."""
    if proc is None or proc.poll() is not None:
        return
    proc.terminate()
    try:
        proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait(timeout=5)


def main() -> int:
    api_env = os.environ.copy()
    api_env["PYTHONUNBUFFERED"] = "1"

    api_proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--host", API_HOST, "--port", API_PORT],
        cwd=str(ROOT_DIR),
        env=api_env,
    )
    web_proc: subprocess.Popen[bytes] | None = None
    shutting_down = False

    def handle_signal(signum: int, _frame: object) -> None:
        nonlocal shutting_down
        shutting_down = True
        terminate_process(web_proc)
        terminate_process(api_proc)
        raise SystemExit(128 + signum)

    signal.signal(signal.SIGTERM, handle_signal)
    signal.signal(signal.SIGINT, handle_signal)

    try:
        wait_for_api(api_proc)

        web_env = os.environ.copy()
        web_env["NODE_ENV"] = "production"
        web_env["HOST"] = "0.0.0.0"
        web_env["PORT"] = os.environ.get("PORT", "3000")
        web_env["API_ORIGIN"] = f"http://{API_HOST}:{API_PORT}"

        web_proc = subprocess.Popen(
            ["node", "server.js"],
            cwd=str(FRONTEND_DIR),
            env=web_env,
        )

        while not shutting_down:
            api_code = api_proc.poll()
            if api_code is not None:
                print(f"API exited unexpectedly with code {api_code}", file=sys.stderr, flush=True)
                terminate_process(web_proc)
                return api_code or 1

            web_code = web_proc.poll()
            if web_code is not None:
                print(f"Frontend server exited unexpectedly with code {web_code}", file=sys.stderr, flush=True)
                terminate_process(api_proc)
                return web_code or 1

            time.sleep(0.5)
    finally:
        terminate_process(web_proc)
        terminate_process(api_proc)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
