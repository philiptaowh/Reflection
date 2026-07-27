"""Phase 7 — Persistence regression.

Ensures backend writes (commit) reach the SQLite file, and that the
multi-step commit paths (§6.2.5 restore, §6.2.7 new_cognition mode)
hold the two writes in a single transaction.
"""

import sqlite3
from pathlib import Path

from app.config import settings
from app.db import DB_DIR


def _db_path() -> Path:
    return DB_DIR / ("test_reflections.db" if settings.APP_ENV == "test" else settings.DB_PATH)


def _direct_select_cognition(cog_id: str):
    """Read the SQLite file directly — bypasses any open session."""
    path = _db_path()
    with sqlite3.connect(path) as conn:
        row = conn.execute(
            "SELECT id, title, content, status FROM cognitions WHERE id = ?", (cog_id,)
        ).fetchone()
    return row


def _direct_select_log(log_id: str):
    path = _db_path()
    with sqlite3.connect(path) as conn:
        row = conn.execute(
            "SELECT id, cognition_id, situation, experience FROM reflection_logs WHERE id = ?",
            (log_id,),
        ).fetchone()
    return row


def test_commit_persists_cognition_to_sqlite_file(client):
    """T7.1 — POST a cognition; SQLite file must contain it after the request ends."""
    resp = client.post("/api/v1/cognitions", json={
        "title": "PersistProbe", "content": "probe content", "source_text": "probe source",
    })
    assert resp.status_code == 201
    cog_id = resp.json()["data"]["id"]

    # Bypass the API; read the SQLite file directly
    row = _direct_select_cognition(cog_id)
    assert row is not None, "cognition must be in SQLite file after POST"
    assert row[1] == "PersistProbe"
    assert row[2] == "probe content"


def test_commit_persists_log_to_sqlite_file(client):
    """T7.1 — POST a log; SQLite file must contain it."""
    cog_resp = client.post("/api/v1/cognitions", json={
        "title": "LogPersistProbeCog", "content": "c", "source_text": "s",
    })
    cog_id = cog_resp.json()["data"]["id"]

    resp = client.post("/api/v1/logs", json={
        "cognition_id": cog_id,
        "situation": "sit", "analysis": "ana", "result": "res",
        "experience": "exp",
    })
    assert resp.status_code == 201
    log_id = resp.json()["data"]["id"]

    row = _direct_select_log(log_id)
    assert row is not None, "log must be in SQLite file after POST"
    assert row[2] == "sit"
    assert row[3] == "exp"


def test_new_cognition_mode_commit_persists_both(client):
    """§6.2.7 — new_cognition mode writes both cognition AND log atomically."""
    resp = client.post("/api/v1/logs", json={
        "situation": "probe s", "analysis": "probe a", "result": "probe r",
        "experience": "probe e", "cognition_title": "Probe NewCog",
    })
    assert resp.status_code == 201
    body = resp.json()
    cog_id = body["data"]["cognition_id"]
    log_id = body["data"]["id"]

    cog_row = _direct_select_cognition(cog_id)
    log_row = _direct_select_log(log_id)
    assert cog_row is not None
    assert log_row is not None


def test_update_cognition_persists_to_sqlite_file(client):
    """T7.1 — PUT a cognition and verify the file is updated."""
    cog_resp = client.post("/api/v1/cognitions", json={
        "title": "UpdateProbe", "content": "c1", "source_text": "s1",
    })
    cog_id = cog_resp.json()["data"]["id"]

    resp = client.put(f"/api/v1/cognitions/{cog_id}", json={
        "title": "UpdateProbe+1",  # the trailing "+1" mirrors the user's reported scenario
    })
    assert resp.status_code == 200

    row = _direct_select_cognition(cog_id)
    assert row is not None
    assert row[1] == "UpdateProbe+1", "title must reflect PUT payload after request ends"


def test_update_log_persists_to_sqlite_file(client):
    """T7.1 — PUT a log and verify the file is updated."""
    cog_resp = client.post("/api/v1/cognitions", json={
        "title": "LogUpdateCog", "content": "c", "source_text": "s",
    })
    cog_id = cog_resp.json()["data"]["id"]
    log_resp = client.post("/api/v1/logs", json={
        "cognition_id": cog_id,
        "situation": "original sit", "analysis": "a", "result": "r",
    })
    log_id = log_resp.json()["data"]["id"]

    resp = client.put(f"/api/v1/logs/{log_id}", json={
        "situation": "updated sit1",  # trailing "1" mirrors user's reported scenario
    })
    assert resp.status_code == 200

    row = _direct_select_log(log_id)
    assert row is not None
    assert row[2] == "updated sit1"


def test_delete_log_persists_to_sqlite_file(client):
    """T7.1 — DELETE a log and verify the row is gone."""
    cog_resp = client.post("/api/v1/cognitions", json={
        "title": "DeleteLogCog", "content": "c", "source_text": "s",
    })
    cog_id = cog_resp.json()["data"]["id"]
    log_resp = client.post("/api/v1/logs", json={
        "cognition_id": cog_id,
        "situation": "s", "analysis": "a", "result": "r",
    })
    log_id = log_resp.json()["data"]["id"]
    assert _direct_select_log(log_id) is not None

    resp = client.delete(f"/api/v1/logs/{log_id}")
    assert resp.status_code == 204
    assert _direct_select_log(log_id) is None, "log must be removed from SQLite file"


def test_abandon_then_restore_writes_audit_log_in_single_transaction(client):
    """§6.2.5 — restore commits cog update AND audit log atomically."""
    cog_resp = client.post("/api/v1/cognitions", json={
        "title": "RestoreProbe", "content": "c", "source_text": "s",
    })
    cog_id = cog_resp.json()["data"]["id"]

    ab = client.post(f"/api/v1/cognitions/{cog_id}/abandon", json={
        "reason": "测试放弃原因",
    })
    assert ab.status_code == 200

    res = client.post(f"/api/v1/cognitions/{cog_id}/restore", json={
        "reason": "测试恢复原因",
    })
    assert res.status_code == 200

    cog_row = _direct_select_cognition(cog_id)
    assert cog_row is not None
    assert cog_row[3] == "active", "cognition must be active after restore"

    # Audit log should also exist (verify directly via SQL)
    import sqlite3 as _sq
    with _sq.connect(_db_path()) as conn:
        rows = conn.execute(
            "SELECT id, experience FROM reflection_logs WHERE cognition_id = ? AND situation = '(recovery audit)'",
            (cog_id,),
        ).fetchall()
    assert len(rows) == 1
    assert "[放弃原因] 测试放弃原因" in rows[0][1]
    assert "[恢复原因] 测试恢复原因" in rows[0][1]
