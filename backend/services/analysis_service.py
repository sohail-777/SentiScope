import csv
import io

import model_service
from db import now_str
from security import ApiError, clean_review_text

TEXT_COLUMNS = ("review", "text", "review_text", "comment", "content", "body", "feedback")


def own_product(db, user, product_id):
    if product_id in (None, "", 0):
        return None
    try:
        pid = int(product_id)
    except (TypeError, ValueError):
        raise ApiError("Invalid product", 422)
    if not db.one("SELECT id FROM products WHERE id = %s AND user_id = %s", (pid, user["id"])):
        raise ApiError("Product not found", 404)
    return pid


def save_results(db, user, texts, product_id, source):
    results = model_service.analyze_many(texts)
    saved, created = [], now_str()
    for text, r in zip(texts, results):
        p = r["probabilities"]
        rid, _ = db.run(
            "INSERT INTO reviews (user_id, product_id, text, sentiment, confidence, p_negative, p_neutral, p_positive, source, created_at)"
            " VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (user["id"], product_id, text, r["sentiment"], r["confidence"], p["negative"], p["neutral"],
             p["positive"], source, created),
            commit=False,
        )
        saved.append({"id": rid, "text": text, "product_id": product_id, "created_at": created.replace(" ", "T") + "Z", **r})
    db.commit()
    return saved


def summary(items):
    out = {"total": len(items), "positive": 0, "neutral": 0, "negative": 0}
    for i in items:
        out[i["sentiment"]] += 1
    return out


def analyze_one(db, user, settings, review, product_id):
    text = clean_review_text(review, settings.MAX_REVIEW_CHARS)
    return save_results(db, user, [text], own_product(db, user, product_id), "single")[0]


def analyze_batch(db, user, settings, reviews, product_id):
    cap = settings.MAX_BATCH_ITEMS
    if not isinstance(reviews, list) or not reviews:
        raise ApiError("Provide a non-empty 'reviews' list", 422)
    if len(reviews) > cap:
        raise ApiError(f"At most {cap} reviews per batch", 422)
    texts = [clean_review_text(t, settings.MAX_REVIEW_CHARS) for t in reviews]
    results = save_results(db, user, texts, own_product(db, user, product_id), "batch")
    return {"summary": summary(results), "results": results}


def extract_texts(filename, raw, column, cap, max_chars):
    """Parse an uploaded .csv/.txt into (texts, skipped_count)."""
    if not (filename or "").lower().endswith((".csv", ".txt")):
        raise ApiError("Upload a .csv file (or a .txt file with one review per line)", 422)
    try:
        content = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ApiError("File must be UTF-8 encoded", 422)
    if filename.lower().endswith(".txt"):
        texts = [l.strip() for l in content.splitlines() if l.strip()]
    else:
        rows = list(csv.reader(io.StringIO(content)))
        if not rows:
            raise ApiError("The CSV file is empty", 422)
        header = [h.strip().lower() for h in rows[0]]
        wanted = (column or "").strip().lower()
        col = header.index(wanted) if wanted in header else next((header.index(c) for c in TEXT_COLUMNS if c in header), None)
        if col is None:  # no recognisable header: first column is text, first row is data
            col, data = 0, rows
        else:
            data = rows[1:]
        texts = [r[col].strip() for r in data if len(r) > col and r[col].strip()]
    if not texts:
        raise ApiError("No review text found in the file", 422)
    return [t[:max_chars] for t in texts[:cap]], max(0, len(texts) - cap)


def analyze_upload(db, user, settings, filename, raw, column, product_id):
    texts, skipped = extract_texts(filename, raw, column, settings.MAX_BATCH_ITEMS, settings.MAX_REVIEW_CHARS)
    results = save_results(db, user, texts, own_product(db, user, product_id), "csv")
    return {"summary": {**summary(results), "skipped": skipped}, "results": results}
