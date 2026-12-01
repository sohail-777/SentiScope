import csv
import io

from db import ts
from security import ApiError, clamp_int

SORTS = {
    "newest": "r.created_at DESC, r.id DESC",
    "oldest": "r.created_at ASC, r.id ASC",
    "confidence": "r.confidence DESC, r.id DESC",
}
BASE = "SELECT r.*, p.name AS product_name FROM reviews r LEFT JOIN products p ON p.id = r.product_id"


def review_dict(r):
    return {
        "id": r["id"],
        "text": r["text"],
        "sentiment": r["sentiment"],
        "confidence": r["confidence"],
        "probabilities": {"negative": r["p_negative"], "neutral": r["p_neutral"], "positive": r["p_positive"]},
        "product_id": r["product_id"],
        "product_name": r.get("product_name"),
        "source": r["source"],
        "created_at": ts(r["created_at"]),
    }


def _filters(user, sentiment, product_id, q):
    where, params = ["r.user_id = %s"], [user["id"]]
    if sentiment in ("positive", "neutral", "negative"):
        where.append("r.sentiment = %s")
        params.append(sentiment)
    if product_id == "none":
        where.append("r.product_id IS NULL")
    elif product_id and str(product_id).isdigit():
        where.append("r.product_id = %s")
        params.append(int(product_id))
    q = (q or "").strip()
    if q:
        where.append("r.text LIKE %s")
        params.append("%" + q.replace("%", "").replace("_", "") + "%")
    return " AND ".join(where), params


def list_reviews(db, user, sentiment=None, product_id=None, q=None, sort="newest", page=1, per_page=10):
    where, params = _filters(user, sentiment, product_id, q)
    page, per = clamp_int(page, 1, 1, 100000), clamp_int(per_page, 10, 1, 100)
    order = SORTS.get(sort, SORTS["newest"])
    total = db.one(f"SELECT COUNT(*) AS n FROM reviews r WHERE {where}", params)["n"]
    rows = db.all(f"{BASE} WHERE {where} ORDER BY {order} LIMIT %s OFFSET %s", params + [per, (page - 1) * per])
    return {"reviews": [review_dict(r) for r in rows], "page": page, "per_page": per,
            "total": total, "pages": max(1, -(-total // per))}


def export_csv(db, user, sentiment=None, product_id=None, q=None):
    where, params = _filters(user, sentiment, product_id, q)
    rows = db.all(f"{BASE} WHERE {where} ORDER BY r.created_at DESC, r.id DESC LIMIT 20000", params)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["id", "created_at", "product", "sentiment", "confidence", "review"])
    for r in rows:
        w.writerow([r["id"], ts(r["created_at"]), r.get("product_name") or "", r["sentiment"], round(r["confidence"], 4), r["text"]])
    return buf.getvalue()


def get_owned(db, user, rid):
    r = db.one(f"{BASE} WHERE r.id = %s AND r.user_id = %s", (rid, user["id"]))
    if not r:
        raise ApiError("Review not found", 404)
    return r


def move_review(db, user, rid, product_id):
    get_owned(db, user, rid)
    if product_id is not None and not db.one("SELECT id FROM products WHERE id = %s AND user_id = %s", (product_id, user["id"])):
        raise ApiError("Product not found", 404)
    db.run("UPDATE reviews SET product_id = %s WHERE id = %s", (product_id, rid))
    return get_owned(db, user, rid)


def delete_review(db, user, rid):
    get_owned(db, user, rid)
    db.run("DELETE FROM reviews WHERE id = %s", (rid,))


def bulk_delete(db, user, ids):
    if not isinstance(ids, list) or not ids or not all(isinstance(i, int) and not isinstance(i, bool) for i in ids) or len(ids) > 500:
        raise ApiError("Provide a list of up to 500 review ids", 422)
    marks = ",".join(["%s"] * len(ids))
    _, n = db.run(f"DELETE FROM reviews WHERE user_id = %s AND id IN ({marks})", [user["id"], *ids])
    return n
