"""HTTP-level tests with FastAPI's TestClient (needs: pip install fastapi httpx). Run: pytest -q"""
import io

import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")
from fastapi.testclient import TestClient  # noqa: E402

from app import create_app  # noqa: E402


@pytest.fixture()
def client(tmp_path):
    app = create_app({"DB_BACKEND": "sqlite", "SQLITE_PATH": str(tmp_path / "t.db"), "ADMIN_PASSWORD": "Admin@12345",
                      "FRONTEND_DIST": str(tmp_path / "nodist")})
    return TestClient(app)


def reg(c, name="alice", pw="Passw0rd!"):
    r = c.post("/api/auth/register", json={"username": name, "email": f"{name}@x.com", "password": pw})
    assert r.status_code == 201, r.json()
    return {"Authorization": "Bearer " + r.json()["token"]}


def test_health_docs_and_public(client):
    assert client.get("/api/health").json()["db_ok"] is True
    assert client.get("/openapi.json").status_code == 200
    assert client.get("/api/nope").status_code == 404 and client.get("/api/nope").json() == {"error": "Not found"}
    r = client.post("/api/public/analyze", json={"review": "This product is really amazing and useful"})
    assert r.status_code == 200 and r.json()["result"]["sentiment"] == "positive"
    assert client.post("/api/public/analyze", json={"review": "  "}).status_code == 422
    assert client.post("/api/public/analyze", content=b"not json", headers={"Content-Type": "application/json"}).status_code == 422


def test_auth_flow(client):
    assert client.get("/api/auth/me").status_code == 401
    h = reg(client)
    assert client.get("/api/auth/me", headers=h).json()["user"]["username"] == "alice"
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401
    assert client.post("/api/auth/register", json={"username": "ALICE", "email": "n@x.com", "password": "Passw0rd!"}).status_code == 422
    bad = client.post("/api/auth/register", json={"username": "bob", "email": "bad", "password": "short"}).json()
    assert {"email", "password"} <= set(bad["fields"])
    assert client.post("/api/auth/login", json={"username": "alice", "password": "wrong"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": "alice@x.com", "password": "Passw0rd!"}).status_code == 200
    assert client.put("/api/auth/me", headers=h, json={"username": "alice2", "email": "alice@x.com"}).json()["user"]["username"] == "alice2"
    assert client.post("/api/auth/change-password", headers=h, json={"current_password": "Passw0rd!", "new_password": "Newpass123"}).status_code == 200
    assert client.request("DELETE", "/api/auth/me", headers=h, json={"password": "Newpass123"}).status_code == 200


def test_login_rate_limit(client):
    for _ in range(8):
        client.post("/api/auth/login", json={"username": "x", "password": "y"})
    assert client.post("/api/auth/login", json={"username": "x", "password": "y"}).status_code == 429


def test_analyze_products_reviews(client):
    h = reg(client)
    pid = client.post("/api/products", headers=h, json={"name": "Headphones", "category": "Audio"}).json()["product"]["id"]
    r = client.post("/api/analyze", headers=h, json={"review": "Terrible quality, broke after a week. Awful", "product_id": str(pid)})
    assert r.status_code == 201 and r.json()["result"]["sentiment"] == "negative"
    assert client.post("/api/analyze/batch", headers=h, json={"reviews": ["Love it", "Worst ever"], "product_id": pid}).json()["summary"]["total"] == 2
    u = client.post("/api/analyze/upload", headers=h, files={"file": ("r.csv", io.BytesIO(b"review\nGreat stuff\nAwful stuff\n"), "text/csv")}, data={"product_id": ""})
    assert u.status_code == 201 and u.json()["summary"]["total"] == 2
    lst = client.get("/api/reviews", headers=h, params={"per_page": 2, "page": 1}).json()
    assert lst["total"] == 5 and lst["pages"] == 3
    assert "attachment" in client.get("/api/reviews/export", headers=h).headers["content-disposition"]
    assert client.get("/api/analytics/overview", headers=h, params={"days": 7}).json()["total"] == 5
    rid = lst["reviews"][0]["id"]
    assert client.patch(f"/api/reviews/{rid}", headers=h, json={"product_id": None}).status_code == 200
    assert client.delete(f"/api/reviews/{rid}", headers=h).status_code == 200
    assert client.post("/api/reviews/bulk-delete", headers=h, json={"ids": [1, 2]}).status_code == 200
    assert client.delete(f"/api/products/{pid}", headers=h).status_code == 200


def test_admin(client):
    user = reg(client)
    assert client.get("/api/admin/stats", headers=user).status_code == 403
    t = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@12345"}).json()["token"]
    h = {"Authorization": "Bearer " + t}
    assert client.get("/api/admin/stats", headers=h).json()["users"] == 2
    uid = client.get("/api/admin/users", headers=h, params={"q": "ali"}).json()["users"][0]["id"]
    assert client.patch(f"/api/admin/users/{uid}", headers=h, json={"is_active": False}).json()["user"]["is_active"] is False
    assert client.get("/api/auth/me", headers=user).status_code == 401
    assert client.delete(f"/api/admin/users/{uid}", headers=h).status_code == 200
