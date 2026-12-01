import re
from collections import Counter
from datetime import datetime, timedelta, timezone

import model_service
from security import clamp_int

WORD_RE = re.compile(r"[a-z]{3,}")


def overview(db, user, days=30, product_id=None):
    days = clamp_int(days, 30, 1, 365)
    since = (datetime.now(timezone.utc) - timedelta(days=days - 1)).strftime("%Y-%m-%d 00:00:00")
    where, params = ["user_id = %s", "created_at >= %s"], [user["id"], since]
    has_product = bool(product_id and str(product_id).isdigit())
    if has_product:
        where.append("product_id = %s")
        params.append(int(product_id))
    w = " AND ".join(where)

    dist = {"positive": 0, "neutral": 0, "negative": 0}
    for r in db.all(f"SELECT sentiment, COUNT(*) AS n FROM reviews WHERE {w} GROUP BY sentiment", params):
        dist[r["sentiment"]] = int(r["n"])
    total = sum(dist.values())
    avg = db.one(f"SELECT AVG(confidence) AS c FROM reviews WHERE {w}", params)["c"]

    by_day = {}
    for r in db.all(f"SELECT DATE(created_at) AS d, sentiment, COUNT(*) AS n FROM reviews WHERE {w}"
                    f" GROUP BY DATE(created_at), sentiment", params):
        by_day.setdefault(str(r["d"])[:10], {})[r["sentiment"]] = int(r["n"])
    start = datetime.strptime(since[:10], "%Y-%m-%d")
    trend = []
    for i in range(days):  # every day in range, so charts get a continuous axis
        d = (start + timedelta(days=i)).strftime("%Y-%m-%d")
        row = by_day.get(d, {})
        trend.append({"date": d, "positive": row.get("positive", 0), "neutral": row.get("neutral", 0), "negative": row.get("negative", 0)})

    stop = model_service.STOPWORDS()
    counters = {k: Counter() for k in dist}
    for r in db.all(f"SELECT text, sentiment FROM reviews WHERE {w} ORDER BY created_at DESC LIMIT 1000", params):
        counters[r["sentiment"]].update(x for x in set(WORD_RE.findall(r["text"].lower())) if x not in stop)
    keywords = {k: [{"word": a, "count": b} for a, b in c.most_common(10)] for k, c in counters.items()}

    by_product = []
    if not has_product:
        for r in db.all(
            "SELECT p.id, p.name, COUNT(r.id) AS total,"
            " SUM(CASE WHEN r.sentiment = 'positive' THEN 1 ELSE 0 END) AS positive,"
            " SUM(CASE WHEN r.sentiment = 'neutral' THEN 1 ELSE 0 END) AS neutral,"
            " SUM(CASE WHEN r.sentiment = 'negative' THEN 1 ELSE 0 END) AS negative"
            " FROM products p JOIN reviews r ON r.product_id = p.id"
            " WHERE r.user_id = %s AND r.created_at >= %s GROUP BY p.id, p.name ORDER BY total DESC LIMIT 10",
            (user["id"], since)):
            t = int(r["total"])
            by_product.append({"id": r["id"], "name": r["name"], "total": t, "positive": int(r["positive"]),
                               "neutral": int(r["neutral"]), "negative": int(r["negative"]),
                               "score": round((int(r["positive"]) - int(r["negative"])) / t * 100, 1)})

    return {
        "days": days, "total": total, "distribution": dist,
        "average_confidence": round(float(avg), 4) if avg is not None else None,
        "sentiment_score": round((dist["positive"] - dist["negative"]) / total * 100, 1) if total else None,
        "trend": trend, "keywords": keywords, "by_product": by_product,
    }
