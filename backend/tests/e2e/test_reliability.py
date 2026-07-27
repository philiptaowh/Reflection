import logging


def _cognition_payload(title="Reliable"):
    return {"title": title, "content": "content", "source_text": "source"}


def test_create_cognition_idempotent_replay(client):
    headers = {"Idempotency-Key": "same-request"}
    first = client.post("/api/v1/cognitions", json=_cognition_payload(), headers=headers)
    second = client.post("/api/v1/cognitions", json=_cognition_payload(), headers=headers)
    assert first.status_code == second.status_code == 201
    assert first.json()["data"]["id"] == second.json()["data"]["id"]
    assert second.headers["Idempotency-Replayed"] == "true"


def test_idempotency_key_payload_conflict(client):
    headers = {"Idempotency-Key": "conflicting-request"}
    assert client.post("/api/v1/cognitions", json=_cognition_payload("A"), headers=headers).status_code == 201
    conflict = client.post("/api/v1/cognitions", json=_cognition_payload("B"), headers=headers)
    assert conflict.status_code == 409
    assert conflict.json()["code"] == 40901
    assert conflict.json()["request_id"]


def test_request_id_is_echoed_and_validation_is_structured(client):
    response = client.post(
        "/api/v1/logs", json={},
        headers={"X-Request-ID": "reliability-test", "Idempotency-Key": "invalid"},
    )
    assert response.status_code == 422
    assert response.headers["X-Request-ID"] == "reliability-test"
    assert response.json()["request_id"] == "reliability-test"
    assert response.json()["errors"]


def test_client_error_is_accepted_without_arbitrary_metadata(client, caplog):
    with caplog.at_level(logging.ERROR):
        response = client.post("/api/v1/client-errors", json={
            "kind": "runtime", "message": "render failed", "url": "http://localhost/library",
        })
    assert response.status_code == 202
    assert "Client error kind=runtime" in caplog.text
