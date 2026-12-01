"""Tiny database layer.

Production uses MySQL through PyMySQL. For automated tests and zero-setup demos
the same code runs on SQLite (stdlib). SQL in the app is written with ``%s``
placeholders and kept to the portable subset; the wrapper translates for SQLite.
"""
import logging
import sqlite3
from datetime import datetime, timezone


MYSQL_SCHEMA = [
    """CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) NOT NULL UNIQUE,
        email VARCHAR(120) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(10) NOT NULL DEFAULT 'user',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL,
        last_login DATETIME NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
    """CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        name VARCHAR(120) NOT NULL,
        category VARCHAR(80) NULL,
        description TEXT NULL,
        created_at DATETIME NOT NULL,
        UNIQUE KEY uq_product_user_name (user_id, name),
        CONSTRAINT fk_products_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
    """CREATE TABLE IF NOT EXISTS reviews (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        product_id INT NULL,
        text TEXT NOT NULL,
        sentiment VARCHAR(10) NOT NULL,
        confidence DOUBLE NOT NULL,
        p_negative DOUBLE NOT NULL,
        p_neutral DOUBLE NOT NULL,
        p_positive DOUBLE NOT NULL,
        source VARCHAR(10) NOT NULL DEFAULT 'single',
        created_at DATETIME NOT NULL,
        KEY idx_reviews_user_created (user_id, created_at),
        KEY idx_reviews_product (product_id),
        KEY idx_reviews_sentiment (sentiment),
        CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_reviews_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4""",
]

SQLITE_SCHEMA = [
    """CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username VARCHAR(50) NOT NULL UNIQUE COLLATE NOCASE,
        email VARCHAR(120) NOT NULL UNIQUE COLLATE NOCASE,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(10) NOT NULL DEFAULT 'user',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL,
        last_login DATETIME NULL
    )""",
    """CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(120) NOT NULL,
        category VARCHAR(80) NULL,
        description TEXT NULL,
        created_at DATETIME NOT NULL,
        UNIQUE (user_id, name)
    )""",
    """CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        product_id INTEGER NULL REFERENCES products(id) ON DELETE SET NULL,
        text TEXT NOT NULL,
        sentiment VARCHAR(10) NOT NULL,
        confidence DOUBLE NOT NULL,
        p_negative DOUBLE NOT NULL,
        p_neutral DOUBLE NOT NULL,
        p_positive DOUBLE NOT NULL,
        source VARCHAR(10) NOT NULL DEFAULT 'single',
        created_at DATETIME NOT NULL
    )""",
    "CREATE INDEX IF NOT EXISTS idx_reviews_user_created ON reviews (user_id, created_at)",
    "CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews (product_id)",
    "CREATE INDEX IF NOT EXISTS idx_reviews_sentiment ON reviews (sentiment)",
]


def now_str():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def ts(value):
    """Normalise DB timestamps (datetime on MySQL, str on SQLite) to ISO-8601 UTC."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%dT%H:%M:%SZ")
    return str(value).replace(" ", "T")[:19] + "Z"


class Conn:
    def __init__(self, raw, dialect):
        self.raw = raw
        self.dialect = dialect

    def _q(self, sql):
        return sql.replace("%s", "?") if self.dialect == "sqlite" else sql

    def all(self, sql, params=()):
        cur = self.raw.cursor()
        cur.execute(self._q(sql), tuple(params))
        rows = [dict(r) for r in cur.fetchall()]
        cur.close()
        return rows

    def one(self, sql, params=()):
        rows = self.all(sql, params)
        return rows[0] if rows else None

    def run(self, sql, params=(), commit=True):
        """Execute a write. Returns (lastrowid, rowcount)."""
        cur = self.raw.cursor()
        cur.execute(self._q(sql), tuple(params))
        out = (cur.lastrowid, cur.rowcount)
        cur.close()
        if commit:
            self.raw.commit()
        return out

    def commit(self):
        self.raw.commit()

    def rollback(self):
        try:
            self.raw.rollback()
        except Exception:
            pass

    def close(self):
        try:
            self.raw.close()
        except Exception:
            pass


def open_connection(cfg, with_database=True):
    if cfg["DB_BACKEND"] == "sqlite":
        raw = sqlite3.connect(cfg["SQLITE_PATH"], timeout=15, check_same_thread=False)
        raw.row_factory = sqlite3.Row
        raw.execute("PRAGMA foreign_keys = ON")
        return Conn(raw, "sqlite")
    import pymysql
    import pymysql.cursors

    raw = pymysql.connect(
        host=cfg["MYSQL_HOST"],
        port=cfg["MYSQL_PORT"],
        user=cfg["MYSQL_USER"],
        password=cfg["MYSQL_PASSWORD"],
        database=cfg["MYSQL_DATABASE"] if with_database else None,
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=False,
    )
    return Conn(raw, "mysql")


def init_db(cfg):
    """Create the database (MySQL), tables and the seed admin account."""
    from security import hash_password  # local import avoids a circular import

    if cfg["DB_BACKEND"] == "mysql":
        boot = open_connection(cfg, with_database=False)
        name = cfg["MYSQL_DATABASE"].replace("`", "")
        boot.run(f"CREATE DATABASE IF NOT EXISTS `{name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
        boot.close()
    conn = open_connection(cfg)
    for stmt in MYSQL_SCHEMA if cfg["DB_BACKEND"] == "mysql" else SQLITE_SCHEMA:
        conn.run(stmt)
    if not conn.one("SELECT id FROM users WHERE role = %s LIMIT 1", ("admin",)):
        conn.run(
            "INSERT INTO users (username, email, password_hash, role, is_active, created_at) VALUES (%s,%s,%s,%s,%s,%s)",
            (
                cfg["ADMIN_USERNAME"],
                cfg["ADMIN_EMAIL"].lower(),
                hash_password(cfg["ADMIN_PASSWORD"]),
                "admin",
                1,
                now_str(),
            ),
        )
        logging.getLogger(__name__).warning("Seeded admin account '%s' - change its password after first login.", cfg["ADMIN_USERNAME"])
    conn.close()
