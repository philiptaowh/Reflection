import logging

from fastapi import APIRouter

from app.schemas.client_error import ClientErrorCreate

router = APIRouter(prefix="/api/v1/client-errors", tags=["observability"])
log = logging.getLogger(__name__)


@router.post("", status_code=202, response_model=dict)
def report_client_error(body: ClientErrorCreate):
    # Never accept request bodies, form values, credentials, or arbitrary metadata.
    writer = log.error if body.level == "error" else log.warning
    writer(
        "Client error kind=%s client_request_id=%s url=%s message=%s stack=%s timestamp=%s",
        body.kind, body.request_id or "-", body.url or "-", body.message,
        body.stack or "-", body.timestamp or "-",
    )
    return {"code": 0, "data": {"accepted": True}}
