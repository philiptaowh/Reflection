"""T2.1 E2E tests: Cognition CRUD + state machine."""


class TestCognitionCRUD:
    def test_create_cognition_success(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Test Cognition",
            "content": "Some content for testing.",
            "source_text": "Test source.",
        })
        assert resp.status_code == 201
        body = resp.json()
        assert body["code"] == 0
        assert body["data"]["title"] == "Test Cognition"
        assert body["data"]["status"] == "active"
        assert body["data"]["id"]

    def test_create_cognition_title_too_long(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "x" * 121,
            "content": "content",
            "source_text": "source",
        })
        assert resp.status_code == 422

    def test_list_active_cognitions(self, client):
        # Create 2 active cognitions
        client.post("/api/v1/cognitions", json={
            "title": "Active 1", "content": "c", "source_text": "s",
        })
        client.post("/api/v1/cognitions", json={
            "title": "Active 2", "content": "c", "source_text": "s",
        })
        resp = client.get("/api/v1/cognitions?status=active")
        assert resp.status_code == 200
        body = resp.json()
        assert body["code"] == 0
        assert len(body["data"]) >= 2

    def test_list_abandoned_cognitions(self, client):
        # Create and abandon a cognition
        resp = client.post("/api/v1/cognitions", json={
            "title": "To Abandon", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]
        client.post(f"/api/v1/cognitions/{cog_id}/abandon", json={"reason": "test reason"})

        resp = client.get("/api/v1/cognitions?status=abandoned")
        assert resp.status_code == 200
        body = resp.json()
        assert len(body["data"]) >= 1
        assert all(c["status"] == "abandoned" for c in body["data"])

    def test_get_cognition_detail(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Detail Test", "content": "detail content", "source_text": "source",
        })
        cog_id = resp.json()["data"]["id"]

        resp = client.get(f"/api/v1/cognitions/{cog_id}")
        assert resp.status_code == 200
        body = resp.json()
        assert body["data"]["title"] == "Detail Test"
        assert body["data"]["content"] == "detail content"

    def test_get_nonexistent_cognition(self, client):
        resp = client.get("/api/v1/cognitions/nonexistent-id")
        assert resp.status_code == 404
        body = resp.json()
        assert body["code"] == 90000

    def test_update_cognition(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Original", "content": "original content", "source_text": "source",
        })
        cog_id = resp.json()["data"]["id"]

        resp = client.put(f"/api/v1/cognitions/{cog_id}", json={
            "title": "Updated Title",
        })
        assert resp.status_code == 200
        assert resp.json()["data"]["title"] == "Updated Title"
        assert resp.json()["data"]["content"] == "original content"  # unchanged


class TestStateMachine:
    def test_abandon_requires_reason_min_4_chars(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Abandon Test", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        # Empty reason
        resp = client.post(f"/api/v1/cognitions/{cog_id}/abandon", json={"reason": ""})
        assert resp.status_code == 422

        # Short reason (3 chars)
        resp = client.post(f"/api/v1/cognitions/{cog_id}/abandon", json={"reason": "abc"})
        assert resp.status_code == 422

    def test_abandon_success(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Abandon OK", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        resp = client.post(f"/api/v1/cognitions/{cog_id}/abandon", json={"reason": "valid reason"})
        assert resp.status_code == 200
        body = resp.json()
        assert body["data"]["status"] == "abandoned"
        assert body["data"]["abandoned_reason"] == "valid reason"
        assert body["data"]["abandoned_at"] is not None

    def test_double_abandon_returns_409(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Double Abandon", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        client.post(f"/api/v1/cognitions/{cog_id}/abandon", json={"reason": "first abandon"})
        resp = client.post(f"/api/v1/cognitions/{cog_id}/abandon", json={"reason": "second abandon"})
        assert resp.status_code == 409
        assert resp.json()["code"] == 40900

    def test_restore_success(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Restore Test", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        client.post(f"/api/v1/cognitions/{cog_id}/abandon", json={"reason": "temp abandon"})

        resp = client.post(f"/api/v1/cognitions/{cog_id}/restore", json={"reason": "valid restore reason"})
        assert resp.status_code == 200
        body = resp.json()
        assert body["data"]["status"] == "active"
        assert body["data"]["restored_reason"] == "valid restore reason"
        assert body["data"]["restored_at"] is not None

    def test_restore_active_returns_409(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Restore Active", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        resp = client.post(f"/api/v1/cognitions/{cog_id}/restore", json={"reason": "should fail"})
        assert resp.status_code == 409

    def test_restore_creates_audit_log(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Audit Test", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        client.post(f"/api/v1/cognitions/{cog_id}/abandon", json={"reason": "reason for abandon"})
        client.post(f"/api/v1/cognitions/{cog_id}/restore", json={"reason": "reason for restore"})

        # Check logs for audit entry
        resp = client.get(f"/api/v1/cognitions/{cog_id}/logs")
        assert resp.status_code == 200
        logs = resp.json()["data"]
        audit_logs = [log for log in logs if log["situation"] == "(recovery audit)"]
        assert len(audit_logs) == 1
        assert "[放弃原因] reason for abandon" in audit_logs[0]["experience"]
        assert "[恢复原因] reason for restore" in audit_logs[0]["experience"]
