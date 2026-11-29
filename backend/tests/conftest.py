import os
import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///./test_vertex.db")
os.environ.setdefault("STT_PROVIDER", "mock")
os.environ.setdefault("LLM_PROVIDER", "mock")
os.environ.setdefault("FRONTEND_ORIGIN", "http://localhost:3000")

from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def cleanup_test_db():
    yield
    if os.path.exists("test_vertex.db"):
        try:
            os.remove("test_vertex.db")
        except OSError:
            pass


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c
