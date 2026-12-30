"""Login check and per-user rate limit for /chat."""
import logging
import os

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth import exceptions as google_errors
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from db import allow_hit

log = logging.getLogger("flight.auth")
bearer = HTTPBearer(auto_error=False)

CHAT_LIMIT, CHAT_WINDOW = 20, 60  # requests per seconds, per user


def current_uid(cred: HTTPAuthorizationCredentials | None = Depends(bearer)) -> str:
    """Return the Firebase user id from a valid ID token, otherwise refuse."""
    project = os.environ.get("FIREBASE_PROJECT_ID")
    if not project:
        raise HTTPException(503, "Login isn't configured on the server.")
    if cred is None:
        raise HTTPException(401, "Please sign in to use the chat.")
    try:
        claims = id_token.verify_firebase_token(
            cred.credentials, google_requests.Request(), audience=project)
        if claims["iss"] != f"https://securetoken.google.com/{project}" or not claims["sub"]:
            raise ValueError("wrong issuer or empty user id")
    except google_errors.TransportError:
        raise HTTPException(503, "Couldn't check your login. Please try again.")
    except (ValueError, KeyError, google_errors.GoogleAuthError) as e:
        log.warning("Firebase token rejected: %s", e)
        raise HTTPException(401, "Your login has expired. Please sign in again.")
    return claims["sub"]


def chat_user(uid: str = Depends(current_uid)) -> str:
    if not allow_hit(uid, CHAT_LIMIT, CHAT_WINDOW):
        raise HTTPException(429, "You're going a bit fast. Try again in a minute.")
    return uid
