from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_session
from app.schemas.cognition import CognitionResponse
from app.utils.search import search_cognitions

router = APIRouter(prefix="/api/v1/search", tags=["search"])


@router.get("", response_model=dict)
def search(
    q: str = Query(min_length=1),
    scope: str = Query(default="cognitions", pattern="^(cognitions|logs|all)$"),
    session: Session = Depends(get_session),
):
    if scope in ("cognitions", "all"):
        cognitions = search_cognitions(session, q)
        result = {
            "cognitions": [
                CognitionResponse.model_validate(c).model_dump(mode="json")
                for c in cognitions
            ],
        }
    else:
        result = {"cognitions": []}

    return {"code": 0, "data": result}
