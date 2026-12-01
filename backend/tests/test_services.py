"""Framework-free tests of the business logic (SQLite, no FastAPI needed)."""
import pytest

from security import ApiError, RateLimiter, create_token, decode_token, hash_password, verify_password
from services import admin_service, analysis_service, analytics_service, auth_service, product_service, review_service


def mk(db, name="alice", pw="Passw0rd!"):
    return auth_service.register(db, name, f"{name}@x.com", pw)


def test_password_hashing_and_werkzeug_compat():
    h = hash_password("Secret123")
    assert verify_password("Secret123", h) and not verify_password("nope", h)
    wz = pytest.importorskip("werkzeug.security")  # hashes created by the earlier Flask version
    assert verify_password("Secret123", wz.generate_password_hash("Secret123"))
    assert not verify_password("x", "garbage")


def test_tokens():
    t = create_token({"id": 7, "role": "user"}, "k" * 32, 1)
    assert decode_token(t, "k" * 32) == 7
    with pytest.raises(ApiError) as e:
        decode_token(t, "other" * 8)
    assert e.value.status == 401
    with pytest.raises(ApiError):
        decode_token(create_token({"id": 1, "role": "user"}, "k" * 32, -1), "k" * 32)


def test_rate_limiter():
    rl = RateLimiter()
    for _ in range(3):
        rl.hit("k", 3, 60)
    with pytest.raises(ApiError) as e:
        rl.hit("k", 3, 60)
    assert e.value.status == 429
    RateLimiter(enabled=False).hit("k", 0, 60)


def test_auth(db):
    u = mk(db)
    assert u["role"] == "user"
    with pytest.raises(ApiError) as e:
        auth_service.register(db, "ALICE", "n@x.com", "Passw0rd!")
    assert e.value.status == 422 and "username" in e.value.fields
    with pytest.raises(ApiError) as e:
        auth_service.register(db, "bob", "bad", "short")
    assert {"email", "password"} <= set(e.value.fields)
    with pytest.raises(ApiError) as e:
        auth_service.login(db, "alice", "wrong")
    assert e.value.status == 401
    assert auth_service.login(db, "alice@x.com", "Passw0rd!")["last_login"]
    assert auth_service.update_profile(db, u, "alice2", "alice@x.com")["username"] == "alice2"
    u = db.one("SELECT * FROM users WHERE id = %s", (u["id"],))
    with pytest.raises(ApiError):
        auth_service.change_password(db, u, "nope", "Newpass123")
    auth_service.change_password(db, u, "Passw0rd!", "Newpass123")
    assert auth_service.login(db, "alice2", "Newpass123")
    # seeded admin can log in and cannot delete itself as last admin
    admin = auth_service.login(db, "admin", "Admin@12345")
    with pytest.raises(ApiError):
        auth_service.delete_account(db, admin, "Admin@12345")


def test_disabled_account_cannot_login(db):
    u = mk(db)
    admin = auth_service.login(db, "admin", "Admin@12345")
    admin_service.update_user(db, admin, u["id"], {"is_active": False})
    with pytest.raises(ApiError) as e:
        auth_service.login(db, "alice", "Passw0rd!")
    assert e.value.status == 403


def test_analysis_products_reviews_analytics(db, settings):
    u = mk(db)
    p = product_service.create_product(db, u, "Headphones", "Audio", None)
    with pytest.raises(ApiError):
        product_service.create_product(db, u, "Headphones", None, None)

    r = analysis_service.analyze_one(db, u, settings, "Terrible quality, broke after a week. Awful waste of money", p["id"])
    assert r["sentiment"] == "negative" and r["keywords"]
    with pytest.raises(ApiError) as e:
        analysis_service.analyze_one(db, u, settings, "   ", None)
    assert e.value.status == 422
    with pytest.raises(ApiError) as e:
        analysis_service.analyze_one(db, u, settings, "ok", 999)
    assert e.value.status == 404

    b = analysis_service.analyze_batch(db, u, settings, ["Love it, great taste, will buy again", "Worst purchase ever, disgusting"], p["id"])
    assert b["summary"]["total"] == 2
    with pytest.raises(ApiError):
        analysis_service.analyze_batch(db, u, settings, [], None)

    csvdata = b"review,rating\nExcellent product highly recommend,5\nBad bad bad,1\n"
    up = analysis_service.analyze_upload(db, u, settings, "r.csv", csvdata, None, None)
    assert up["summary"]["total"] == 2 and up["summary"]["skipped"] == 0
    assert analysis_service.analyze_upload(db, u, settings, "r.txt", b"nice\nawful\n", None, None)["summary"]["total"] == 2
    for bad in (("r.pdf", b"x"), ("r.csv", b"\xff\xfe"), ("r.csv", b"")):
        with pytest.raises(ApiError):
            analysis_service.analyze_upload(db, u, settings, bad[0], bad[1], None, None)

    lst = review_service.list_reviews(db, u, per_page=2, page=1)
    assert lst["total"] == 7 and len(lst["reviews"]) == 2 and lst["pages"] == 4
    assert review_service.list_reviews(db, u, sentiment="negative")["total"] >= 1
    assert review_service.list_reviews(db, u, product_id=str(p["id"]))["total"] == 3
    assert review_service.list_reviews(db, u, product_id="none")["total"] == 4
    assert review_service.list_reviews(db, u, q="Excellent")["total"] == 1
    assert review_service.export_csv(db, u).startswith("id,created_at,product")

    prod = product_service.get_product(db, u, p["id"])
    assert prod["product"]["review_count"] == 3 and len(prod["recent_reviews"]) == 3
    assert product_service.list_products(db, u)["unassigned"]["review_count"] == 4

    an = analytics_service.overview(db, u, 7)
    assert an["total"] == 7 and len(an["trend"]) == 7 and sum(an["distribution"].values()) == 7
    assert an["by_product"][0]["name"] == "Headphones"
    assert analytics_service.overview(db, u, 7, str(p["id"]))["total"] == 3

    rid = lst["reviews"][0]["id"]
    assert review_service.move_review(db, u, rid, None)["product_id"] is None
    review_service.delete_review(db, u, rid)
    ids = [x["id"] for x in review_service.list_reviews(db, u)["reviews"][:2]]
    assert review_service.bulk_delete(db, u, ids) == 2
    with pytest.raises(ApiError):
        review_service.bulk_delete(db, u, ["x"])
    product_service.delete_product(db, u, p["id"])
    assert review_service.list_reviews(db, u)["total"] == 4


def test_isolation_between_users(db, settings):
    a, b = mk(db, "alice"), mk(db, "bobby")
    rid = analysis_service.analyze_one(db, a, settings, "great", None)["id"]
    with pytest.raises(ApiError) as e:
        review_service.get_owned(db, b, rid)
    assert e.value.status == 404
    with pytest.raises(ApiError):
        review_service.delete_review(db, b, rid)
    assert review_service.list_reviews(db, b)["total"] == 0
    pa = product_service.create_product(db, a, "P", None, None)
    with pytest.raises(ApiError):
        product_service.get_product(db, b, pa["id"])


def test_admin(db, settings):
    u = mk(db)
    admin = auth_service.login(db, "admin", "Admin@12345")
    analysis_service.analyze_one(db, u, settings, "good", None)
    s = admin_service.stats(db)
    assert s["users"] == 2 and s["reviews"] == 1 and s["top_users"][0]["username"] == "alice"
    users = admin_service.list_users(db, "ali")
    assert users["total"] == 1 and users["users"][0]["review_count"] == 1
    assert admin_service.update_user(db, admin, u["id"], {"role": "admin"})["role"] == "admin"
    with pytest.raises(ApiError) as e:
        admin_service.update_user(db, admin, admin["id"], {"role": "user"})
    assert e.value.status == 400
    with pytest.raises(ApiError):
        admin_service.update_user(db, admin, u["id"], {"role": "root"})
    with pytest.raises(ApiError):
        admin_service.delete_user(db, admin, admin["id"])
    admin_service.delete_user(db, admin, u["id"])
    with pytest.raises(ApiError) as e:
        admin_service.delete_user(db, admin, u["id"])
    assert e.value.status == 404
