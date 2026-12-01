from db import now_str
from security import (ApiError, hash_password, public_user, validate_credentials, verify_password)


def register(db, username, email, password):
    username, email, password = (username or "").strip(), (email or "").strip().lower(), password or ""
    validate_credentials(username, email, password)
    if db.one("SELECT id FROM users WHERE LOWER(username) = %s", (username.lower(),)):
        raise ApiError("Please fix the highlighted fields", 422, {"username": "Username is already taken"})
    if db.one("SELECT id FROM users WHERE email = %s", (email,)):
        raise ApiError("Please fix the highlighted fields", 422, {"email": "Email is already registered"})
    uid, _ = db.run(
        "INSERT INTO users (username, email, password_hash, role, is_active, created_at) VALUES (%s,%s,%s,'user',1,%s)",
        (username, email, hash_password(password), now_str()),
    )
    return db.one("SELECT * FROM users WHERE id = %s", (uid,))


def login(db, ident, password):
    ident = (ident or "").strip().lower()
    user = db.one("SELECT * FROM users WHERE LOWER(username) = %s OR email = %s", (ident, ident))
    if not user or not verify_password(password or "", user["password_hash"]):
        raise ApiError("Invalid username or password", 401)
    if not user["is_active"]:
        raise ApiError("This account has been disabled", 403)
    db.run("UPDATE users SET last_login = %s WHERE id = %s", (now_str(), user["id"]))
    return db.one("SELECT * FROM users WHERE id = %s", (user["id"],))


def update_profile(db, user, username, email):
    username = (username or user["username"]).strip()
    email = (email or user["email"]).strip().lower()
    validate_credentials(username, email)
    if db.one("SELECT id FROM users WHERE LOWER(username) = %s AND id <> %s", (username.lower(), user["id"])):
        raise ApiError("Please fix the highlighted fields", 422, {"username": "Username is already taken"})
    if db.one("SELECT id FROM users WHERE email = %s AND id <> %s", (email, user["id"])):
        raise ApiError("Please fix the highlighted fields", 422, {"email": "Email is already registered"})
    db.run("UPDATE users SET username = %s, email = %s WHERE id = %s", (username, email, user["id"]))
    return db.one("SELECT * FROM users WHERE id = %s", (user["id"],))


def change_password(db, user, current_password, new_password):
    if not verify_password(current_password or "", user["password_hash"]):
        raise ApiError("Please fix the highlighted fields", 422, {"current_password": "Current password is incorrect"})
    validate_credentials(password=new_password or "")
    db.run("UPDATE users SET password_hash = %s WHERE id = %s", (hash_password(new_password), user["id"]))


def delete_account(db, user, password):
    if not verify_password(password or "", user["password_hash"]):
        raise ApiError("Password is incorrect", 422)
    if user["role"] == "admin" and db.one("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'")["n"] <= 1:
        raise ApiError("The last admin account cannot be deleted", 400)
    db.run("DELETE FROM users WHERE id = %s", (user["id"],))
