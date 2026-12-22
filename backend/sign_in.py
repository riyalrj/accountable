"""The shared app's sign-in: checks a Supabase token and turns it into the person's id.

A token is accepted only if our own Supabase project signed it with one of its public keys, for
someone who has signed in, and it hasn't run out. The keys are fetched once and kept, and fetched
again when a token names a key that isn't known, at most once every 30 seconds.
"""

import json
import threading
import time
import urllib.request
from collections.abc import Callable
from typing import TYPE_CHECKING

import jwt

from backend.errors import ApiError

if TYPE_CHECKING:
    from backend.db import Database

# The kinds of signature Supabase's own keys make. A shared secret, or none, is never accepted.
ALGORITHMS = ("ES256", "RS256")
CANT_CHECK = ApiError(
    503, "Accountable couldn't reach Supabase to check your sign-in. Try again in a moment."
)


def fetch_keys(address: str) -> dict:
    with urllib.request.urlopen(address, timeout=10) as response:
        return json.load(response)


class SupabaseSignIn:
    def __init__(
        self,
        url: str,
        publishable_key: str,
        *,
        fetch: Callable[[str], dict] = fetch_keys,
        leeway: int = 30,
        refetch_after: float = 30,
    ):
        """`leeway` allows for a computer whose clock is a little out, in seconds."""
        self.url = url.rstrip("/")
        self.publishable_key = publishable_key
        self.issuer = f"{self.url}/auth/v1"
        self._fetch, self._leeway, self._refetch_after = fetch, leeway, refetch_after
        self._keys: dict[str, jwt.PyJWK] = {}
        self._tried_at: float | None = None
        self._failed = False
        self._lock = threading.Lock()

    def settings(self, database: "Database") -> dict:
        return {"supabase": {"url": self.url, "key": self.publishable_key}}

    def user_id(self, token: str) -> str | None:
        try:
            header = jwt.get_unverified_header(token)
        except jwt.InvalidTokenError:
            return None
        algorithm = header.get("alg")
        if algorithm not in ALGORITHMS:
            return None
        key = self._key(header.get("kid"))
        if key is None or key.algorithm_name != algorithm:
            return None
        try:
            claims = jwt.decode(
                token,
                key,
                algorithms=[algorithm],
                audience="authenticated",
                issuer=self.issuer,
                leeway=self._leeway,
                options={"require": ["exp", "iat", "sub", "aud", "iss"]},
            )
        except jwt.InvalidTokenError:
            return None
        if claims.get("role") != "authenticated" or claims.get("is_anonymous"):
            return None
        return str(claims["sub"])

    def _key(self, name: str | None) -> jwt.PyJWK | None:
        """A known key, or one fetched now. While the keys can't be fetched, a 503."""
        with self._lock:
            if name not in self._keys:
                last = self._tried_at
                if last is None or time.monotonic() - last >= self._refetch_after:
                    self._keys = self._fetch_now()
                elif self._failed:
                    raise CANT_CHECK
            return self._keys.get(name or "")

    def _fetch_now(self) -> dict[str, jwt.PyJWK]:
        self._tried_at = time.monotonic()
        try:
            published = self._fetch(f"{self.issuer}/.well-known/jwks.json")["keys"]
        except (OSError, ValueError, KeyError, TypeError) as error:
            self._failed = True
            raise CANT_CHECK from error
        self._failed = False
        keys = {}
        for jwk in published:
            try:
                key = jwt.PyJWK(jwk)
            except jwt.PyJWKError:
                continue
            if jwk.get("kid") and key.algorithm_name in ALGORITHMS:
                keys[jwk["kid"]] = key
        return keys
