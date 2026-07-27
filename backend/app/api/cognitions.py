import uuid

from fastapi import APIRouter, Depends, Header, Query, Response
from sqlalchemy.orm import Session

from app.db import get_session
from app.schemas.cognition import (
    AbandonRequest,
    CognitionCreate,
    CognitionResponse,
    CognitionUpdate,
    RestoreRequest,
)
from app.services.cognition_service import CognitionService
from app.services.idempotency_service import execute_idempotent

router = APIRouter(prefix="/api/v1/cognitions", tags=["cognitions"])


@router.get("", response_model=dict)
def list_cognitions(
    status: str = Query(default="active", pattern="^(active|abandoned)$"),
    session: Session = Depends(get_session),
):
    svc = CognitionService(session)
    if status == "abandoned":
        items = svc.list_abandoned()
    else:
        items = svc.list_active()
    return {
        "code": 0,
        "data": [CognitionResponse.model_validate(c).model_dump(mode="json") for c in items],
    }


@router.post("", status_code=201, response_model=dict)
def create_cognition(
    body: CognitionCreate,
    response: Response,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key", max_length=128),
    session: Session = Depends(get_session),
):
    svc = CognitionService(session)
    payload = body.model_dump(mode="json")
    key = idempotency_key or str(uuid.uuid4())

    def action():
        cog = svc.create(title=body.title.strip(), content=body.content.strip(),
                         source_text=body.source_text.strip(), commit=False)
        return {"code": 0, "data": CognitionResponse.model_validate(cog).model_dump(mode="json")}

    result, replayed = execute_idempotent(
        session, operation="create_cognition", key=key, payload=payload,
        status_code=201, action=action,
    )
    response.headers["Idempotency-Replayed"] = str(replayed).lower()
    return result


@router.get("/{cognition_id}", response_model=dict)
def get_cognition(
    cognition_id: str,
    session: Session = Depends(get_session),
):
    svc = CognitionService(session)
    cog = svc.get(cognition_id)
    return {
        "code": 0,
        "data": CognitionResponse.model_validate(cog).model_dump(mode="json"),
    }


@router.put("/{cognition_id}", response_model=dict)
def update_cognition(
    cognition_id: str,
    body: CognitionUpdate,
    session: Session = Depends(get_session),
):
    svc = CognitionService(session)
    cog = svc.update(
        cognition_id=cognition_id,
        title=body.title.strip() if body.title else None,
        content=body.content.strip() if body.content else None,
        source_text=body.source_text.strip() if body.source_text else None,
    )
    return {
        "code": 0,
        "data": CognitionResponse.model_validate(cog).model_dump(mode="json"),
    }


@router.post("/{cognition_id}/abandon", response_model=dict)
def abandon_cognition(
    cognition_id: str,
    body: AbandonRequest,
    session: Session = Depends(get_session),
):
    svc = CognitionService(session)
    cog = svc.abandon(cognition_id, body.reason)
    return {
        "code": 0,
        "data": CognitionResponse.model_validate(cog).model_dump(mode="json"),
    }


@router.post("/{cognition_id}/restore", response_model=dict)
def restore_cognition(
    cognition_id: str,
    body: RestoreRequest,
    session: Session = Depends(get_session),
):
    svc = CognitionService(session)
    cog = svc.restore(cognition_id, body.reason)
    return {
        "code": 0,
        "data": CognitionResponse.model_validate(cog).model_dump(mode="json"),
    }


@router.get("/{cognition_id}/logs", response_model=dict)
def get_cognition_logs(
    cognition_id: str,
    session: Session = Depends(get_session),
):
    from app.schemas.log import LogResponse
    svc = CognitionService(session)
    logs = svc.get_logs(cognition_id)
    return {
        "code": 0,
        "data": [LogResponse.model_validate(log).model_dump(mode="json") for log in logs],
    }
