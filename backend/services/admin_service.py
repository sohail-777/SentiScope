from security import ApiError, clamp_int, public_user


def stats(db):
    one = lambda sql: int(db.one(sql)["n"] or 0)
    sentiments = {r["sentiment"]: int(r["n"]) for r in db.all("SELECT sentiment, COUNT(*) AS n FROM reviews GROUP BY sentiment")}
    top = db.all("SELECT u.username, COUNT(r.id) AS reviews FROM users u LEFT JOIN reviews r ON r.user_id = u.id"
                 " GROUP BY u.id, u.username ORDER BY reviews DESC LIMIT 5")
    return {
        "users": one("SELECT COUNT(*) AS n FROM users"),
        "active_users": one("SELECT COUNT(*) AS n FROM users WHERE is_active = 1"),
        "admins": one("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'"),
        "products": one("SELECT COUNT(*) AS n FROM products"),
        "reviews": one("SELECT COUNT(*) AS n FROM reviews"),
        "sentiments": {k: sentiments.get(k, 0) for k in ("positive", "neutral", "negative")},
        "top_users": [{"username": t["username"], "reviews": int(t["reviews"])} for t in top],
    }


def list_users(db, q=None, page=1, per_page=10):
    page, per = clamp_int(page, 1, 1, 100000), clamp_int(per_page, 10, 1, 100)
    q = (q or "").strip()
    where, params = "1 = 1", []
    if q:
        like = "%" + q.replace("%", "").replace("_", "") + "%"
        where, params = "(username LIKE %s OR email LIKE %s)", [like, like]
    total = int(db.one(f"SELECT COUNT(*) AS n FROM users WHERE {where}", params)["n"])
    rows = db.all(
        f"SELECT u.*, (SELECT COUNT(*) FROM reviews r WHERE r.user_id = u.id) AS review_count FROM users u"
        f" WHERE {where} ORDER BY u.created_at DESC, u.id DESC LIMIT %s OFFSET %s", params + [per, (page - 1) * per])
    return {"users": [{**public_user(u), "review_count": int(u["review_count"])} for u in rows],
            "page": page, "per_page": per, "total": total, "pages": max(1, -(-total // per))}


def update_user(db, admin, uid, changes):
    u = db.one("SELECT * FROM users WHERE id = %s", (uid,))
    if not u:
        raise ApiError("User not found", 404)
    role = changes.get("role", u["role"])
    active = int(bool(changes.get("is_active", u["is_active"])))
    if role not in ("user", "admin"):
        raise ApiError("Role must be 'user' or 'admin'", 422)
    if uid == admin["id"] and (role != "admin" or not active):
        raise ApiError("You cannot demote or disable your own account", 400)
    db.run("UPDATE users SET role = %s, is_active = %s WHERE id = %s", (role, active, uid))
    return public_user(db.one("SELECT * FROM users WHERE id = %s", (uid,)))


def delete_user(db, admin, uid):
    if uid == admin["id"]:
        raise ApiError("You cannot delete your own account here", 400)
    _, n = db.run("DELETE FROM users WHERE id = %s", (uid,))
    if not n:
        raise ApiError("User not found", 404)
