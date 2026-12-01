"""Framework-free security helpers: errors, password hashing, JWT, validation, rate limiting."""
import base64
import hashlib
import hmac
import os
import re
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

import jwt

from db import ts


class ApiError(Exception):
    def __init__(self, message, status=400, fields=None):
        super().__init__(message)
        self.message, self.status, self.fields = message, status, fields


# ---------------------------------------------------------------- passwords (stdlib scrypt)
_N, _R, _P = 2**14, 8, 1


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, maxmem=128 * _N * _R * 2)
    return "scrypt${}${}${}${}${}".format(_N, _R, _P, base64.b64encode(salt).decode(), base64.b64encode(dk).decode())


def verify_password(password: str, stored: str) -> bool:
    """Verifies our own format and the Werkzeug format used by the earlier Flask version."""
    try:
        if stored.startswith("scrypt$"):
            _, n, r, p, salt, dk = stored.split("$")
            n, r, p = int(n), int(r), int(p)
            calc = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=n, r=r, p=p, maxmem=128 * n * r * 2)
            return hmac.compare_digest(calc, base64.b64decode(dk))
        if stored.startswith("scrypt:"):  # werkzeug: scrypt:N:r:p$salt$hexhash
            params, salt, hexhash = stored.split("$")
            _, n, r, p = params.split(":")
            n, r, p = int(n), int(r), int(p)
            calc = hashlib.scrypt(password.encode(), salt=salt.encode(), n=n, r=r, p=p, maxmem=132 * n * r * p)
            return hmac.compare_digest(calc.hex(), hexhash)
    except (ValueError, TypeError):
        return False
    return False


# ---------------------------------------------------------------- tokens
def create_token(user, secret, hours):
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user["id"]), "role": user["role"], "iat": now, "exp": now + timedelta(hours=hours)}
    return jwt.encode(payload, secret, algorithm="HS256")


def decode_token(token, secret):
    """Returns the user id from a valid token or raises ApiError(401)."""
    try:
        data = jwt.decode(token, secret, algorithms=["HS256"])
        return int(data["sub"])
    except jwt.ExpiredSignatureError:
        raise ApiError("Session expired, please sign in again", 401)
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise ApiError("Invalid token", 401)


def public_user(u):
    return {
        "id": u["id"],
        "username": u["username"],
        "email": u["email"],
        "role": u["role"],
        "is_active": bool(u["is_active"]),
        "created_at": ts(u["created_at"]),
        "last_login": ts(u.get("last_login")),
    }


# ---------------------------------------------------------------- validation
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
USERNAME_RE = re.compile(r"^[A-Za-z0-9_.-]{3,30}$")


def validate_credentials(username=None, email=None, password=None):
    errors = {}
    if username is not None and not USERNAME_RE.match(username or ""):
        errors["username"] = "3-30 characters: letters, numbers, dot, dash or underscore"
    if email is not None and not EMAIL_RE.match(email or ""):
        errors["email"] = "Enter a valid email address"
    if password is not None:
        if len(password or "") < 8 or not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
            errors["password"] = "At least 8 characters with a letter and a number"
    if errors:
        raise ApiError("Please fix the highlighted fields", 422, errors)


def clean_review_text(value, max_chars):
    if not isinstance(value, str) or not value.strip():
        raise ApiError("Review text is required", 422)
    value = value.strip()
    if len(value) > max_chars:
        raise ApiError(f"Review text must be at most {max_chars} characters", 422)
    return value


def clamp_int(value, default, lo=1, hi=1000):
    try:
        v = int(value)
    except (TypeError, ValueError):
        v = default
    return max(lo, min(hi, v))


# ---------------------------------------------------------------- rate limiting (in-memory, per process)
class RateLimiter:
    def __init__(self, enabled=True):
        self.enabled = enabled
        self._hits = defaultdict(deque)

    def hit(self, key, limit, window):
        """Raise 429 when `key` made more than `limit` calls in the last `window` seconds."""
        if not self.enabled:
            return
        now = time.time()
        q = self._hits[key]
        while q and q[0] < now - window:
            q.popleft()
        if len(q) >= limit:
            raise ApiError("Too many requests, please slow down", 429)
        q.append(now)
