"""Start the API: `uv run python -m backend` (used by npm run dev and the tests)."""

import uvicorn

from backend import settings


def main() -> None:
    # 127.0.0.1, not localhost, so IPv4 and IPv6 can't disagree (plan risk 7).
    uvicorn.run(
        "backend.main:app",
        host="127.0.0.1",
        port=settings.api_port(),
        access_log=False,
        log_level="warning",
    )


if __name__ == "__main__":
    main()
