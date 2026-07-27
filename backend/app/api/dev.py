from fastapi import APIRouter, HTTPException

from app.config import settings
from app.db import Base, engine

router = APIRouter()


@router.post("/api/v1/dev/reset-db")
def reset_db():
    if settings.APP_ENV != "test":
        raise HTTPException(403, "Only available in test env")
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    return {"code": 0, "data": {"ok": True}}
