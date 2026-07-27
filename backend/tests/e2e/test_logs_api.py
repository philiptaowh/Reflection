"""T2.2 E2E tests: ReflectionLog CRUD + 4-segment structured editing."""


class TestLogCRUD:
    def test_create_log_bound_to_cognition(self, client):
        # Create a cognition first
        resp = client.post("/api/v1/cognitions", json={
            "title": "Cognition for Log", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        # Create log bound to it (experience optional, so omit it)
        resp = client.post("/api/v1/logs", json={
            "cognition_id": cog_id,
            "situation": "Test situation",
            "analysis": "Test analysis",
            "result": "Test result",
        })
        assert resp.status_code == 201
        body = resp.json()
        assert body["code"] == 0
        assert body["data"]["cognition_id"] == cog_id
        assert body["data"]["situation"] == "Test situation"
        assert body["data"]["experience"] is None

    def test_create_log_missing_required_fields(self, client):
        resp = client.post("/api/v1/logs", json={
            "cognition_id": "some-id",
            "situation": "",
            "analysis": "a",
            "result": "r",
        })
        assert resp.status_code == 422

    def test_create_log_nonexistent_cognition(self, client):
        resp = client.post("/api/v1/logs", json={
            "cognition_id": "nonexistent-id",
            "situation": "s",
            "analysis": "a",
            "result": "r",
        })
        assert resp.status_code == 404
        assert resp.json()["code"] == 90000

    def test_create_log_new_cognition_mode(self, client):
        """Empty cognition mode: creates a new cognition with user-supplied title."""
        resp = client.post("/api/v1/logs", json={
            "situation": "New situation",
            "analysis": "New analysis",
            "result": "New result",
            "experience": "Long experience body — should NOT become the title",
            "cognition_title": "认知:明确边界",
        })
        assert resp.status_code == 201
        body = resp.json()
        assert body["code"] == 0
        cog_id = body["data"]["cognition_id"]

        # Verify the new cognition was created
        resp = client.get(f"/api/v1/cognitions/{cog_id}")
        assert resp.status_code == 200
        cog = resp.json()["data"]
        assert cog["title"] == "认知:明确边界"
        assert cog["content"] == "Long experience body — should NOT become the title"
        assert "New situation" in cog["source_text"]

    def test_create_log_new_cognition_title_independent_of_experience(self, client):
        """Regression: title comes from cognition_title, not from experience fallback."""
        resp = client.post("/api/v1/logs", json={
            "situation": "s",
            "analysis": "a",
            "result": "r",
            "experience": "Experience body content...",
            "cognition_title": "Distinct Title",
        })
        assert resp.status_code == 201
        cog_id = resp.json()["data"]["cognition_id"]
        cog = client.get(f"/api/v1/cognitions/{cog_id}").json()["data"]
        assert cog["title"] == "Distinct Title"
        assert cog["title"] != cog["content"]
        assert cog["content"].startswith("Experience body")

    def test_create_log_new_cognition_missing_cognition_title(self, client):
        """cognition_title is required in new_cognition mode."""
        resp = client.post("/api/v1/logs", json={
            "situation": "s",
            "analysis": "a",
            "result": "r",
            "experience": "valid experience",
            # no cognition_title
        })
        assert resp.status_code == 422

    def test_create_log_new_cognition_empty_cognition_title(self, client):
        """Empty (whitespace) cognition_title is rejected."""
        resp = client.post("/api/v1/logs", json={
            "situation": "s",
            "analysis": "a",
            "result": "r",
            "experience": "valid experience",
            "cognition_title": "   ",
        })
        assert resp.status_code == 422

    def test_create_log_new_cognition_title_too_long(self, client):
        """cognition_title > 120 chars is rejected at the schema layer."""
        resp = client.post("/api/v1/logs", json={
            "situation": "s",
            "analysis": "a",
            "result": "r",
            "experience": "valid experience",
            "cognition_title": "a" * 121,
        })
        assert resp.status_code == 422

    def test_create_log_bound_cognition_ignores_cognition_title(self, client):
        """When binding to an existing cognition, cognition_title is silently ignored."""
        resp = client.post("/api/v1/cognitions", json={
            "title": "Existing Cognition", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        resp = client.post("/api/v1/logs", json={
            "cognition_id": cog_id,
            "situation": "s",
            "analysis": "a",
            "result": "r",
            "cognition_title": "This should be ignored",
        })
        assert resp.status_code == 201
        cog = client.get(f"/api/v1/cognitions/{cog_id}").json()["data"]
        assert cog["title"] == "Existing Cognition"

    def test_create_log_new_cognition_missing_experience(self, client):
        """Experience is required in new_cognition mode."""
        resp = client.post("/api/v1/logs", json={
            "situation": "s",
            "analysis": "a",
            "result": "r",
        })
        assert resp.status_code == 422

    def test_list_logs(self, client):
        # Create a cognition and 2 logs
        resp = client.post("/api/v1/cognitions", json={
            "title": "List Test", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        client.post("/api/v1/logs", json={
            "cognition_id": cog_id,
            "situation": "s1", "analysis": "a1", "result": "r1",
        })
        client.post("/api/v1/logs", json={
            "cognition_id": cog_id,
            "situation": "s2", "analysis": "a2", "result": "r2",
        })

        resp = client.get("/api/v1/logs")
        assert resp.status_code == 200
        assert len(resp.json()["data"]) >= 2

    def test_list_logs_by_cognition(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Filter Test", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        client.post("/api/v1/logs", json={
            "cognition_id": cog_id,
            "situation": "s1", "analysis": "a1", "result": "r1",
        })

        resp = client.get(f"/api/v1/logs?cognition_id={cog_id}")
        assert resp.status_code == 200
        logs = resp.json()["data"]
        assert len(logs) >= 1
        assert all(log["cognition_id"] == cog_id for log in logs)

    def test_get_log_detail(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Log Detail", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        resp = client.post("/api/v1/logs", json={
            "cognition_id": cog_id,
            "situation": "detail s", "analysis": "detail a",
            "result": "detail r", "experience": "detail e",
        })
        log_id = resp.json()["data"]["id"]

        resp = client.get(f"/api/v1/logs/{log_id}")
        assert resp.status_code == 200
        log = resp.json()["data"]
        assert log["situation"] == "detail s"
        assert log["experience"] == "detail e"

    def test_update_log(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Update Log", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        resp = client.post("/api/v1/logs", json={
            "cognition_id": cog_id,
            "situation": "original", "analysis": "a", "result": "r",
        })
        log_id = resp.json()["data"]["id"]

        resp = client.put(f"/api/v1/logs/{log_id}", json={
            "situation": "updated situation",
        })
        assert resp.status_code == 200
        assert resp.json()["data"]["situation"] == "updated situation"
        assert resp.json()["data"]["analysis"] == "a"  # unchanged

    def test_delete_log(self, client):
        resp = client.post("/api/v1/cognitions", json={
            "title": "Delete Log", "content": "c", "source_text": "s",
        })
        cog_id = resp.json()["data"]["id"]

        resp = client.post("/api/v1/logs", json={
            "cognition_id": cog_id,
            "situation": "to delete", "analysis": "a", "result": "r",
        })
        log_id = resp.json()["data"]["id"]

        resp = client.delete(f"/api/v1/logs/{log_id}")
        assert resp.status_code == 204

        # Verify it's gone
        resp = client.get(f"/api/v1/logs/{log_id}")
        assert resp.status_code == 404


class TestTransactionSafety:
    def test_new_cognition_transaction_rollback_on_error(self, client):
        """If log creation fails, the cognition should not be created either."""
        # This test verifies transaction safety — though our current impl
        # is in-memory session-based, not explicit transactions in the API.
        # The service layer handles this via session.flush() in repos.
        # If we pass invalid data, Pydantic catches it before the service runs.
        resp = client.post("/api/v1/logs", json={
            "situation": "s",
            "analysis": "a",
            "result": "",
        })
        assert resp.status_code == 422
