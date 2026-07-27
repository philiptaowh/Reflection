from datetime import datetime

from pydantic import BaseModel, Field, model_validator


class LogCreate(BaseModel):
    """Unified log creation body.

    - If cognition_id is provided: bind to existing cognition (experience optional).
      cognition_title is ignored in this branch.
    - If cognition_id is None: new_cognition mode. Both experience AND cognition_title
      are required; cognition_title is promoted to the new cognition's title field.
    """
    cognition_id: str | None = None
    situation: str = Field(min_length=1)
    analysis: str = Field(min_length=1)
    result: str = Field(min_length=1)
    experience: str | None = None
    cognition_title: str | None = Field(default=None, min_length=1, max_length=120)

    @model_validator(mode="after")
    def check_new_cognition_fields(self):
        if self.cognition_id is None:
            if not self.experience or not self.experience.strip():
                raise ValueError("experience is required in new_cognition mode")
            if not self.cognition_title or not self.cognition_title.strip():
                raise ValueError("cognition_title is required in new_cognition mode")
        return self


class LogUpdate(BaseModel):
    situation: str | None = None
    analysis: str | None = None
    result: str | None = None
    experience: str | None = None


class LogResponse(BaseModel):
    id: str
    cognition_id: str
    situation: str
    analysis: str
    result: str
    experience: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
