"""The shared app's check on a Supabase token, in sign-in.md.

The keys are made as the tests run, so none is written in a file.
"""

import base64
import hashlib
import hmac
import json
import secrets
import time
import uuid

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from jwt.algorithms import ECAlgorithm, RSAAlgorithm

from backend.errors import ApiError
from backend.sign_in import SupabaseSignIn

PROJECT = "https://ourproject.supabase.co"
PERSON = str(uuid.uuid4())


class Project:
    """A Supabase project: its keys, the tokens it signs, and its list of public keys."""

    def __init__(self):
        self.keys = {}
        self.fetches = 0
        self.down = False
        self.add_key("first", "ES256")

    def add_key(self, name: str, algorithm: str) -> None:
        if algorithm == "ES256":
            private = ec.generate_private_key(ec.SECP256R1())
            public = json.loads(ECAlgorithm.to_jwk(private.public_key()))
        else:
            private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
            public = json.loads(RSAAlgorithm.to_jwk(private.public_key()))
        self.keys[name] = (private, public | {"kid": name, "alg": algorithm, "use": "sig"})

    def fetch(self, address: str) -> dict:
        assert address == f"{PROJECT}/auth/v1/.well-known/jwks.json"
        self.fetches += 1
        if self.down:
            raise OSError("Supabase can't be reached")
        return {"keys": [public for _, public in self.keys.values()]}

    def token(self, key: str = "first", **changes) -> str:
        now = int(time.time())
        claims = {
            "iss": f"{PROJECT}/auth/v1",
            "aud": "authenticated",
            "sub": PERSON,
            "role": "authenticated",
            "iat": now,
            "exp": now + 3600,
            "is_anonymous": False,
        } | changes
        claims = {name: value for name, value in claims.items() if value is not None}
        private, public = self.keys[key]
        return jwt.encode(claims, private, algorithm=public["alg"], headers={"kid": key})


@pytest.fixture
def project():
    return Project()


@pytest.fixture
def sign_in(project):
    return SupabaseSignIn(PROJECT, "sb_publishable_x", fetch=project.fetch)


def test_a_good_token_gives_the_persons_id(project, sign_in):
    assert sign_in.user_id(project.token()) == PERSON


def test_an_rs256_key_is_accepted_too(project, sign_in):
    project.add_key("rsa", "RS256")
    assert sign_in.user_id(project.token("rsa")) == PERSON


@pytest.mark.parametrize(
    "changes",
    [
        {"iss": "https://anotherproject.supabase.co/auth/v1"},
        {"exp": int(time.time()) - 31},
        {"aud": "anon"},
        {"aud": None},
        {"role": "anon"},
        {"is_anonymous": True},
        {"sub": None},
        {"exp": None},
    ],
    ids=[
        "another project's",
        "run out",
        "the wrong audience",
        "no audience",
        "the anonymous role",
        "an anonymous user's",
        "nobody in it",
        "no end",
    ],
)
def test_a_token_that_cant_be_trusted_is_refused(project, sign_in, changes):
    assert sign_in.user_id(project.token(**changes)) is None


def test_a_wrong_signature_is_refused(project, sign_in):
    other = Project()
    assert sign_in.user_id(other.token()) is None
    header, claims, _ = project.token().split(".")
    _, _, someone_elses = other.token().split(".")
    assert sign_in.user_id(f"{header}.{claims}.{someone_elses}") is None


def part(value: dict | bytes) -> str:
    """A part of a token, encoded the way tokens are."""
    raw = value if isinstance(value, bytes) else json.dumps(value).encode()
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def signed_by_hand(header: dict, claims: dict, secret: bytes) -> str:
    unsigned = f"{part(header)}.{part(claims)}"
    return f"{unsigned}.{part(hmac.new(secret, unsigned.encode(), hashlib.sha256).digest())}"


def test_a_shared_secret_or_no_signature_is_refused(project, sign_in):
    claims = jwt.decode(project.token(), options={"verify_signature": False})
    secret = jwt.encode(claims, "a-secret-that-anyone-could-guess-1", algorithm="HS256")
    unsigned = f"{part({'alg': 'none', 'kid': 'first'})}.{part(claims)}."
    # The project's public key, which anyone can fetch, used as if it were a shared secret
    public = json.dumps(project.keys["first"][1]).encode()
    public_as_secret = signed_by_hand({"alg": "HS256", "kid": "first"}, claims, public)
    for token in (secret, unsigned, public_as_secret):
        assert sign_in.user_id(token) is None


def test_a_shared_secret_in_the_public_key_list_is_ignored(project, sign_in):
    """Anyone can read the list, so a token signed with a secret from it proves nothing."""
    secret = secrets.token_bytes(32)
    project.keys["shared"] = (
        secret,
        {"kty": "oct", "k": part(secret), "kid": "shared", "alg": "HS256", "use": "sig"},
    )
    claims = jwt.decode(project.token(), options={"verify_signature": False})
    assert (
        sign_in.user_id(signed_by_hand({"alg": "HS256", "kid": "shared"}, claims, secret)) is None
    )
    assert sign_in.user_id(project.token()) == PERSON


@pytest.mark.parametrize("token", ["made-up-alex", "", "a.b.c", "not even close"])
def test_a_teammates_id_or_rubbish_is_refused(sign_in, token):
    assert sign_in.user_id(token) is None


def test_a_key_that_isnt_known_is_refused(project, sign_in):
    other = Project()
    other.keys = {"unknown": other.keys["first"]}
    assert sign_in.user_id(other.token("unknown")) is None


def test_a_clock_20_seconds_slow_still_works(project, sign_in):
    """The token looks as if it was issued 20 seconds from now."""
    ahead = int(time.time()) + 20
    assert sign_in.user_id(project.token(iat=ahead, nbf=ahead)) == PERSON


def test_the_keys_are_fetched_once_and_kept(project, sign_in):
    for _ in range(5):
        sign_in.user_id(project.token())
    assert project.fetches == 1


def test_new_keys_are_fetched_when_a_new_name_turns_up(project, sign_in, monkeypatch):
    sign_in.user_id(project.token())
    project.add_key("second", "ES256")
    later = time.monotonic() + 31
    monkeypatch.setattr(time, "monotonic", lambda: later)
    assert sign_in.user_id(project.token("second")) == PERSON
    assert project.fetches == 2


def test_a_flood_of_made_up_names_doesnt_cause_a_flood_of_requests(project, sign_in):
    sign_in.user_id(project.token())
    for number in range(50):
        project.add_key(f"made-up-{number}", "ES256")
        assert sign_in.user_id(project.token(f"made-up-{number}")) is None
    assert project.fetches == 1


def test_if_the_keys_cant_be_fetched_its_a_503(project, sign_in, monkeypatch):
    project.down = True
    for _ in range(3):
        with pytest.raises(ApiError) as raised:
            sign_in.user_id(project.token())
        assert raised.value.status == 503
    assert project.fetches == 1

    project.down = False
    later = time.monotonic() + 31
    monkeypatch.setattr(time, "monotonic", lambda: later)
    assert sign_in.user_id(project.token()) == PERSON


def test_known_keys_still_work_while_supabase_is_down(project, sign_in):
    sign_in.user_id(project.token())
    project.down = True
    assert sign_in.user_id(project.token()) == PERSON


def test_the_browser_gets_the_address_and_the_publishable_key(sign_in):
    assert sign_in.settings(None) == {"supabase": {"url": PROJECT, "key": "sb_publishable_x"}}
