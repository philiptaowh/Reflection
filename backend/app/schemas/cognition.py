from datetime import datetime

from pydantic import BaseModel, Field


class CognitionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    content: str = Field(min_length=1)
    source_text: str = Field(min_length=1)


class CognitionUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    content: str | None = None
    source_text: str | None = None


class CognitionResponse(BaseModel):
    id: str
    title: str
    content: str
    source_text: str
    status: str
    abandoned_reason: str | None = None
    restored_reason: str | None = None
    created_at: datetime
    updated_at: datetime
    abandoned_at: datetime | None = None
    restored_at: datetime | None = None

    model_config = {"from_attributes": True}


class AbandonRequest(BaseModel):
    reason: str = Field(min_length=4)


class RestoreRequest(BaseModel):
    reason: str = Field(min_length=4)
