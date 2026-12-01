from db import now_str, ts
from security import ApiError
from services.review_service import review_dict

STATS_SQL = (
    "SELECT product_id, COUNT(*) AS total,"
    " SUM(CASE WHEN sentiment = 'positive' THEN 1 ELSE 0 END) AS positive,"
    " SUM(CASE WHEN sentiment = 'neutral' THEN 1 ELSE 0 END) AS neutral,"
    " SUM(CASE WHEN sentiment = 'negative' THEN 1 ELSE 0 END) AS negative"
    " FROM reviews WHERE user_id = %s GROUP BY product_id"
)


def stats_of(row):
    total = int(row["total"]) if row else 0
    pos, neu, neg = (int(row[k] or 0) if row else 0 for k in ("positive", "neutral", "negative"))
    return {"review_count": total, "positive": pos, "neutral": neu, "negative": neg,
            "score": round((pos - neg) / total * 100, 1) if total else None}


def product_dict(p, stats_row):
    return {"id": p["id"], "name": p["name"], "category": p["category"], "description": p["description"],
            "created_at": ts(p["created_at"]), **stats_of(stats_row)}


def _stats_for(db, user, pid):
    return next((r for r in db.all(STATS_SQL, (user["id"],)) if r["product_id"] == pid), None)


def _fields(name, category, description, existing=None):
    name = ((name if name is not None else (existing["name"] if existing else "")) or "").strip()
    if not name or len(name) > 120:
        raise ApiError("Please fix the highlighted fields", 422, {"name": "Name is required (max 120 characters)"})
    return name, (category or "").strip()[:80] or None, (description or "").strip()[:2000] or None


def list_products(db, user):
    stats = {r["product_id"]: r for r in db.all(STATS_SQL, (user["id"],))}
    rows = db.all("SELECT * FROM products WHERE user_id = %s ORDER BY created_at DESC, id DESC", (user["id"],))
    return {"products": [product_dict(p, stats.get(p["id"])) for p in rows], "unassigned": stats_of(stats.get(None))}


def create_product(db, user, name, category, description):
    name, category, description = _fields(name, category, description)
    if db.one("SELECT id FROM products WHERE user_id = %s AND name = %s", (user["id"], name)):
        raise ApiError("Please fix the highlighted fields", 422, {"name": "You already have a product with this name"})
    pid, _ = db.run("INSERT INTO products (user_id, name, category, description, created_at) VALUES (%s,%s,%s,%s,%s)",
                    (user["id"], name, category, description, now_str()))
    return product_dict(db.one("SELECT * FROM products WHERE id = %s", (pid,)), None)


def owned(db, user, pid):
    p = db.one("SELECT * FROM products WHERE id = %s AND user_id = %s", (pid, user["id"]))
    if not p:
        raise ApiError("Product not found", 404)
    return p


def get_product(db, user, pid):
    p = owned(db, user, pid)
    recent = db.all(
        "SELECT r.*, p.name AS product_name FROM reviews r LEFT JOIN products p ON p.id = r.product_id"
        " WHERE r.user_id = %s AND r.product_id = %s ORDER BY r.created_at DESC, r.id DESC LIMIT 10", (user["id"], pid))
    return {"product": product_dict(p, _stats_for(db, user, pid)), "recent_reviews": [review_dict(r) for r in recent]}


def update_product(db, user, pid, name, category, description):
    p = owned(db, user, pid)
    name, category, description = _fields(name, category, description, p)
    if db.one("SELECT id FROM products WHERE user_id = %s AND name = %s AND id <> %s", (user["id"], name, pid)):
        raise ApiError("Please fix the highlighted fields", 422, {"name": "You already have a product with this name"})
    db.run("UPDATE products SET name=%s, category=%s, description=%s WHERE id=%s", (name, category, description, pid))
    return product_dict(db.one("SELECT * FROM products WHERE id = %s", (pid,)), _stats_for(db, user, pid))


def delete_product(db, user, pid):
    owned(db, user, pid)
    db.run("DELETE FROM products WHERE id = %s", (pid,))  # reviews stay; product_id -> NULL
