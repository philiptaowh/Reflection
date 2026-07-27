from typing import Literal

from pydantic import BaseModel, Field


class ClientErrorCreate(BaseModel):
    level: Literal["error", "warning"] = "error"
    kind: Literal["api", "runtime", "promise", "render"]
    message: str = Field(min_length=1, max_length=500)
    stack: str | None = Field(default=None, max_length=4000)
    url: str | None = Field(default=None, max_length=500)
    request_id: str | None = Field(default=None, max_length=128)
    timestamp: str | None = Field(default=None, max_length=64)
