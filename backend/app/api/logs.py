import uuid

from fastapi import APIRouter, Depends, Header, Query, Response
from sqlalchemy.orm import Session

from app.db import get_session
from app.schemas.log import LogCreate, LogResponse, LogUpdate
from app.services.log_service import LogService
from app.services.idempotency_service import execute_idempotent

router = APIRouter(prefix="/api/v1/logs", tags=["logs"])


@router.get("", response_model=dict)
def list_logs(
    cognition_id: str | None = Query(default=None),
    session: Session = Depends(get_session),
):
    svc = LogService(session)
    if cognition_id:
        items = svc.list_by_cognition(cognition_id)
    else:
        items = svc.list_all()
    return {
        "code": 0,
        "data": [LogResponse.model_validate(log).model_dump(mode="json") for log in items],
    }


@router.post("", status_code=201, response_model=dict)
def create_log(
    body: LogCreate,
    response: Response,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key", max_length=128),
    session: Session = Depends(get_session),
):
    """Create a log.
    - If cognition_id is present: bind to existing cognition (experience optional).
    - If cognition_id is absent: new_cognition mode (experience required).
    """
    svc = LogService(session)

    payload = body.model_dump(mode="json")
    key = idempotency_key or str(uuid.uuid4())

    def action():
        if body.cognition_id is not None:
            log_obj = svc.create_with_cognition(
                cognition_id=body.cognition_id, situation=body.situation.strip(),
                analysis=body.analysis.strip(), result=body.result.strip(),
                experience=body.experience.strip() if body.experience else None,
                commit=False,
            )
        else:
            log_obj = svc.create_new_cognition(
                situation=body.situation.strip(), analysis=body.analysis.strip(),
                result=body.result.strip(), experience=body.experience.strip(),
                cognition_title=(body.cognition_title or "").strip(), commit=False,
            )
        return {"code": 0, "data": LogResponse.model_validate(log_obj).model_dump(mode="json")}

    result, replayed = execute_idempotent(
        session, operation="create_log", key=key, payload=payload,
        status_code=201, action=action,
    )
    response.headers["Idempotency-Replayed"] = str(replayed).lower()
    return result


@router.get("/{log_id}", response_model=dict)
def get_log(
    log_id: str,
    session: Session = Depends(get_session),
):
    svc = LogService(session)
    log_obj = svc.get(log_id)
    return {
        "code": 0,
        "data": LogResponse.model_validate(log_obj).model_dump(mode="json"),
    }


@router.put("/{log_id}", response_model=dict)
def update_log(
    log_id: str,
    body: LogUpdate,
    session: Session = Depends(get_session),
):
    svc = LogService(session)
    log_obj = svc.update(
        log_id=log_id,
        situation=body.situation.strip() if body.situation else None,
        analysis=body.analysis.strip() if body.analysis else None,
        result=body.result.strip() if body.result else None,
        experience=body.experience.strip() if body.experience else None,
    )
    return {
        "code": 0,
        "data": LogResponse.model_validate(log_obj).model_dump(mode="json"),
    }


@router.delete("/{log_id}", status_code=204)
def delete_log(
    log_id: str,
    session: Session = Depends(get_session),
):
    svc = LogService(session)
    svc.delete(log_id)
