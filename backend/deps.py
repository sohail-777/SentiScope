"""FastAPI dependencies: settings, per-request DB connection, authentication."""
from typing import Optional

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from db import Conn, open_connection
from security import ApiError, decode_token

bearer = HTTPBearer(auto_error=False, description="JWT from /api/auth/login")


def get_settings(request: Request):
    return request.app.state.settings


def get_db(request: Request):
    conn = open_connection(request.app.state.settings)
    try:
        yield conn
    finally:
        conn.close()


def current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: Conn = Depends(get_db),
    settings=Depends(get_settings),
):
    if creds is None:
        raise ApiError("Authentication required", 401)
    user = db.one("SELECT * FROM users WHERE id = %s", (decode_token(creds.credentials, settings.SECRET_KEY),))
    if not user or not user["is_active"]:
        raise ApiError("Account not found or disabled", 401)
    return user


def admin_user(user=Depends(current_user)):
    if user["role"] != "admin":
        raise ApiError("Admin access required", 403)
    return user


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"
