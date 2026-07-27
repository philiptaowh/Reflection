import os
os.environ["REFLECTIONS_APP_ENV"] = "test"

import pytest
from fastapi.testclient import TestClient

from app.db import Base, SessionLocal, engine, get_session


@pytest.fixture(scope="function")
def db_engine():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def session(db_engine):
    s = SessionLocal()
    try:
        yield s
    finally:
        s.close()


@pytest.fixture
def client(session):
    from app.main import app

    def _override_get_session():
        try:
            yield session
        finally:
            pass

    app.dependency_overrides[get_session] = _override_get_session
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
