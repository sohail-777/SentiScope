"""Application settings, driven by environment variables (see .env.example)."""
import os
from pathlib import Path

try:
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).parent / ".env")
except ImportError:  # python-dotenv is optional
    pass

BASE_DIR = Path(__file__).resolve().parent


def _bool(name, default=True):
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


class Settings:
    """Plain settings object. Pass `overrides` (dict) to change values, e.g. in tests."""

    def __init__(self, overrides=None):
        e = os.getenv
        self.ENV = e("APP_ENV", "development")
        self.SECRET_KEY = e("SECRET_KEY", "dev-only-change-me-please-0123456789")
        self.JWT_EXPIRES_HOURS = int(e("JWT_EXPIRES_HOURS", "12"))

        # "mysql" for real deployments, "sqlite" for tests / zero-setup demos
        self.DB_BACKEND = e("DB_BACKEND", "mysql").lower()
        self.MYSQL_HOST = e("MYSQL_HOST", "127.0.0.1")
        self.MYSQL_PORT = int(e("MYSQL_PORT", "3306"))
        self.MYSQL_USER = e("MYSQL_USER", "root")
        self.MYSQL_PASSWORD = e("MYSQL_PASSWORD", "")
        self.MYSQL_DATABASE = e("MYSQL_DATABASE", "sentiment_db")
        self.SQLITE_PATH = e("SQLITE_PATH", str(BASE_DIR / "sentiment.sqlite3"))

        self.CORS_ORIGINS = [o.strip() for o in e("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]

        self.ADMIN_USERNAME = e("ADMIN_USERNAME", "admin")
        self.ADMIN_EMAIL = e("ADMIN_EMAIL", "admin@example.com")
        self.ADMIN_PASSWORD = e("ADMIN_PASSWORD", "Admin@12345")

        self.MAX_BATCH_ITEMS = int(e("MAX_BATCH_ITEMS", "500"))
        self.MAX_REVIEW_CHARS = int(e("MAX_REVIEW_CHARS", "5000"))
        self.MAX_UPLOAD_BYTES = 2 * 1024 * 1024

        self.MODEL_PATH = e("MODEL_PATH", str(BASE_DIR / "model.pkl"))
        self.VECTORIZER_PATH = e("VECTORIZER_PATH", str(BASE_DIR / "vectorizer.pkl"))
        self.FRONTEND_DIST = e("FRONTEND_DIST", str(BASE_DIR.parent / "frontend" / "dist"))
        self.RATELIMIT_ENABLED = _bool("RATELIMIT_ENABLED", True)

        for k, v in (overrides or {}).items():
            setattr(self, k, v)

    def __getitem__(self, key):  # lets db.py / model_service.py treat it like a mapping
        return getattr(self, key)

    def get(self, key, default=None):
        return getattr(self, key, default)
