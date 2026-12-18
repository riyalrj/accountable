"""The real server, stopped and started again."""

import json
import os
import socket
import subprocess
import sys
import time
import urllib.request
from contextlib import contextmanager
from urllib.error import URLError


def free_port() -> int:
    with socket.create_server(("127.0.0.1", 0)) as listener:
        return listener.getsockname()[1]


@contextmanager
def running(db_path):
    port = free_port()
    settings = {"ACCOUNTABLE_DB": str(db_path), "ACCOUNTABLE_BACKEND_PORT": str(port)}
    server = subprocess.Popen([sys.executable, "-m", "backend"], env=os.environ | settings)
    try:
        address = f"http://127.0.0.1:{port}/api"
        deadline = time.monotonic() + 60
        while True:
            try:
                request(f"{address}/stages")
                break
            except URLError:
                assert server.poll() is None, "The server stopped"
                assert time.monotonic() < deadline, "The server didn't start"
                time.sleep(0.1)
        yield address
    finally:
        server.terminate()
        server.wait(timeout=30)


def request(address: str, values: dict | None = None):
    body = None if values is None else json.dumps(values).encode()
    headers = {"Content-Type": "application/json"}
    with urllib.request.urlopen(urllib.request.Request(address, body, headers)) as response:
        return json.load(response)


def test_changes_are_still_there_after_a_restart(db_path):
    with running(db_path) as address:
        sample_deals = len(request(f"{address}/deals"))
        added = request(f"{address}/deals", {"name": "New tills", "value": 5000})
        request(f"{address}/deals/{added['id']}/move", {"stage": "Proposal", "position": 2})

    with running(db_path) as address:
        assert len(request(f"{address}/deals")) == sample_deals + 1
        kept = request(f"{address}/deals/{added['id']}")
        assert (kept["name"], kept["value"]) == ("New tills", 5000)
        assert (kept["stage"], kept["position"], kept["probability"]) == ("Proposal", 2, 50)
