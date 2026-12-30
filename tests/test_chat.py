from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

import auth
import server


@pytest.fixture
def client(monkeypatch):
    """A fake AI, so tests cost nothing and need no internet."""
    message = SimpleNamespace(content="hello", tool_calls=None)
    reply = SimpleNamespace(choices=[SimpleNamespace(message=message)])
    monkeypatch.setattr(server, "_llm", lambda messages: reply)
    yield TestClient(server.app)
    server.app.dependency_overrides.clear()


def sign_in(uid):
    server.app.dependency_overrides[auth.current_uid] = lambda: uid


def send(client, **kwargs):
    return client.post("/chat", json={"message": "hi"}, **kwargs)


def test_chat_needs_login(client):
    assert send(client).status_code == 401


def test_bad_token_is_refused(client, monkeypatch):
    def reject(*args, **kwargs):
        raise ValueError("bad token")

    # The real check downloads Google's public keys; fake it to stay offline.
    monkeypatch.setattr(auth.id_token, "verify_firebase_token", reject)
    assert send(client, headers={"Authorization": "Bearer junk"}).status_code == 401


def test_signed_in_user_gets_a_reply(client):
    sign_in("u1")
    assert send(client).json()["reply"] == "hello"


def test_rate_limit_is_per_user(client):
    sign_in("u1")
    codes = [send(client).status_code for _ in range(auth.CHAT_LIMIT + 1)]
    assert codes == [200] * auth.CHAT_LIMIT + [429]
    sign_in("u2")
    assert send(client).status_code == 200
