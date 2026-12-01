import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest

from config import Settings


@pytest.fixture()
def settings(tmp_path):
    return Settings({"DB_BACKEND": "sqlite", "SQLITE_PATH": str(tmp_path / "t.db"), "ADMIN_PASSWORD": "Admin@12345"})


@pytest.fixture()
def db(settings):
    import model_service
    from db import init_db, open_connection

    init_db(settings)
    model_service.warm_up(settings)
    conn = open_connection(settings)
    yield conn
    conn.close()
