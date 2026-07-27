"""Verify T1.1 AC: backend skeleton is healthy."""

from sqlalchemy import inspect, text

from app.config import settings


class TestHealthz:
    def test_healthz_returns_ok(self, client):
        resp = client.get("/api/v1/healthz")
        assert resp.status_code == 200
        body = resp.json()
        assert body["code"] == 0
        assert body["data"]["ok"] is True


class TestConfig:
    def test_local_user_id_is_set(self):
        assert settings.LOCAL_USER_ID == "local"


class TestDB:
    def test_tables_exist(self, db_engine):
        inspector = inspect(db_engine)
        tables = inspector.get_table_names()
        assert "cognitions" in tables
        assert "reflection_logs" in tables

    def test_cognitions_columns(self, db_engine):
        inspector = inspect(db_engine)
        cols = {c["name"] for c in inspector.get_columns("cognitions")}
        expected = {
            "id", "title", "content", "source_text", "status",
            "abandoned_reason", "restored_reason", "user_id",
            "created_at", "updated_at", "abandoned_at", "restored_at",
        }
        assert expected.issubset(cols), f"Missing columns: {expected - cols}"

    def test_reflection_logs_columns(self, db_engine):
        inspector = inspect(db_engine)
        cols = {c["name"] for c in inspector.get_columns("reflection_logs")}
        expected = {
            "id", "cognition_id", "situation", "analysis", "result",
            "experience", "user_id", "created_at", "updated_at",
        }
        assert expected.issubset(cols), f"Missing columns: {expected - cols}"

    def test_indexes_exist(self, db_engine):
        inspector = inspect(db_engine)
        all_indexes = []
        for table in ["cognitions", "reflection_logs"]:
            all_indexes.extend(
                idx["name"] for idx in inspector.get_indexes(table)
            )
        required = [
            "idx_cognitions_user_status",
            "idx_cognitions_user_updated",
            "idx_cognitions_user_title",
            "idx_logs_user_cognition_created",
            "idx_logs_user_cognition",
        ]
        for idx in required:
            assert idx in all_indexes, f"Missing index: {idx}"

    def test_pragma_foreign_keys(self, db_engine):
        with db_engine.connect() as conn:
            result = conn.execute(text("PRAGMA foreign_keys")).scalar_one()
            assert result == 1


class TestExceptions:
    def test_exception_hierarchy(self):
        from app.exceptions import (
            DomainError,
            EmptyModeExperienceRequiredError,
            NotFoundError,
            ReasonRequiredError,
            RequiredFieldError,
            StateConflictError,
            ValidationError,
        )
        for cls in [
            DomainError, ValidationError, ReasonRequiredError,
            EmptyModeExperienceRequiredError, RequiredFieldError,
            StateConflictError, NotFoundError,
        ]:
            exc = cls("test")
            assert exc.code > 0
            assert exc.http_status > 0


class TestLogging:
    def test_logging_config(self):
        from app.utils.logging_config import LOG_FILE
        assert LOG_FILE.suffix == ".log"


class TestSearch:
    def test_search_stub_exists(self):
        from app.utils.search import search_cognitions
        assert callable(search_cognitions)
