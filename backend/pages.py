"""Hands out the built frontend, for the shared app.

Any address that isn't a file gives the app's page, so refresh and bookmarks work (G2). Files with a
fingerprint in their name, which `npm run build` puts in assets/, are kept by the browser for good.
The page itself is asked for again each time, so a new version shows straight away.
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse

from backend.errors import ApiError

FOR_GOOD = "public, max-age=31536000, immutable"
EACH_TIME = "no-cache"
NOTHING_HERE = ApiError(404, "There's nothing at this address.")


def serve(app: FastAPI, folder: Path) -> None:
    """Adds the pages after every other route, so /api and /app-settings come first."""
    folder = folder.resolve()
    page = folder / "index.html"

    @app.get("/{address:path}", include_in_schema=False)
    def page_or_file(address: str):
        if address == "api" or address.startswith("api/"):
            raise NOTHING_HERE
        wanted = (folder / address).resolve()
        if address and wanted.is_relative_to(folder) and wanted.is_file():
            cache = FOR_GOOD if wanted.parent == folder / "assets" else EACH_TIME
            return FileResponse(wanted, headers={"Cache-Control": cache})
        # A file that isn't there, such as an old version's script, is a 404 and not the page.
        if "." in address.rsplit("/", 1)[-1]:
            raise NOTHING_HERE
        return FileResponse(page, headers={"Cache-Control": EACH_TIME})
