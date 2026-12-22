"""A pretend Supabase for the end-to-end tests, which never touch the real one.

It runs the real shared app, with the real token checks and the built pages, on a SQLite file. A
made-up sign-in service answers under /auth/v1 at the same address, the way Supabase's does at a
project's. It signs its tokens with a key made when it starts, so none is written in a file.

    npm run build
    uv run python -m backend.tests.pretend_supabase

ACCOUNTABLE_PRETEND_PORT is its port and ACCOUNTABLE_DB its database, which it replaces each time.
The tests add people, with passwords they make as they run, and change what the sign-in service
does, with the requests under /pretend.
"""

import json
import os
import secrets
import sys
import time
import uuid
from pathlib import Path

import jwt
import uvicorn
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse
from jwt.algorithms import ECAlgorithm

from backend import pages
from backend.app import create_app
from backend.settings import REPO_ROOT, db_path
from backend.shared import BUILT_FRONTEND
from backend.sign_in import SupabaseSignIn, fetch_keys

PUBLISHABLE_KEY = "sb_publishable_pretend"
KEY_NAME = "pretend-key"


def refused(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"code": code, "error_code": code, "msg": message}, status)


class PretendAuth:
    def __init__(self, address: str):
        self.issuer = f"{address}/auth/v1"
        self.private_key = ec.generate_private_key(ec.SECP256R1())
        self.people: dict[str, dict] = {}
        self.removed: set[str] = set()
        self.renewals: dict[str, str] = {}
        self.too_many = False
        self.router = self.routes()

    def session(self, email: str) -> dict:
        person = self.people[email]
        now = int(time.time())
        claims = {
            "iss": self.issuer,
            "aud": "authenticated",
            "sub": person["id"],
            "email": email,
            "role": "authenticated",
            "is_anonymous": False,
            "iat": now,
            "exp": now + 3600,
        }
        token = jwt.encode(claims, self.private_key, "ES256", headers={"kid": KEY_NAME})
        renewal = secrets.token_urlsafe(24)
        self.renewals[renewal] = email
        user = {"id": person["id"], "aud": "authenticated", "role": "authenticated"}
        return {
            "access_token": token,
            "token_type": "bearer",
            "expires_in": 3600,
            "refresh_token": renewal,
            "user": user | {"email": email, "app_metadata": {}, "user_metadata": {}},
        }

    def routes(self) -> APIRouter:
        router = APIRouter()

        @router.post("/auth/v1/token")
        async def token(request: Request, grant_type: str):
            sent = await request.json()
            if grant_type == "refresh_token":
                email = self.renewals.get(sent.get("refresh_token", ""))
                if email is None or email in self.removed:
                    message = "Invalid Refresh Token: Refresh Token Not Found"
                    return refused(400, "refresh_token_not_found", message)
                return self.session(email)
            if self.too_many:
                return refused(429, "over_request_rate_limit", "Request rate limit reached")
            person = self.people.get(sent.get("email", ""))
            if (
                person is None
                or person["password"] != sent.get("password")
                or (sent.get("email") in self.removed)
            ):
                return refused(400, "invalid_credentials", "Invalid login credentials")
            return self.session(sent["email"])

        @router.post("/auth/v1/logout", status_code=204)
        def sign_out():
            return Response(status_code=204)

        @router.get("/auth/v1/.well-known/jwks.json")
        def public_keys():
            public = json.loads(ECAlgorithm.to_jwk(self.private_key.public_key()))
            return {"keys": [public | {"kid": KEY_NAME, "alg": "ES256", "use": "sig"}]}

        @router.post("/pretend/people")
        async def add_person(request: Request):
            """Someone added in Supabase's dashboard, who counts as new each time."""
            sent = await request.json()
            self.people[sent["email"]] = {"password": sent["password"], "id": str(uuid.uuid4())}
            self.removed.discard(sent["email"])
            return {}

        @router.post("/pretend/remove")
        async def remove(request: Request):
            """Someone removed in Supabase's dashboard. Their token works until it runs out."""
            self.removed.add((await request.json())["email"])
            return {}

        @router.post("/pretend/too-many")
        async def too_many(request: Request):
            self.too_many = (await request.json())["on"]
            return {}

        @router.post("/pretend/reset")
        def reset():
            self.removed.clear()
            self.too_many = False
            return {}

        return router


def main() -> None:
    port = int(os.environ.get("ACCOUNTABLE_PRETEND_PORT", "8030"))
    address = f"http://localhost:{port}"
    database = db_path().resolve()
    if database.is_relative_to(REPO_ROOT / "data"):
        sys.exit("This replaces its database each time, so ACCOUNTABLE_DB can't be your own data.")
    if not (BUILT_FRONTEND / "index.html").is_file():
        sys.exit("Run `npm run build` first.")
    database.parent.mkdir(parents=True, exist_ok=True)
    database.unlink(missing_ok=True)

    # Its own keys, fetched at 127.0.0.1, because on Windows localhost tries ::1 first and waits
    def own_keys(url: str) -> dict:
        return fetch_keys(url.replace("//localhost:", "//127.0.0.1:"))

    sign_in = SupabaseSignIn(address, PUBLISHABLE_KEY, fetch=own_keys)
    app = create_app(Path(database), sign_in)
    app.include_router(PretendAuth(address).router)
    pages.serve(app, BUILT_FRONTEND)
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__":
    main()
