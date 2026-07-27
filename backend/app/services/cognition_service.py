import logging
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.exceptions import (
    NotFoundError,
    ReasonRequiredError,
    StateConflictError,
)
from app.repositories.cognition_repo import CognitionRepository
from app.repositories.log_repo import LogRepository
from app.utils.state_machine import format_restore_experience

log = logging.getLogger(__name__)


class CognitionService:
    def __init__(self, session: Session):
        self.session = session
        self.cog_repo = CognitionRepository(session)
        self.log_repo = LogRepository(session)

    def list_active(self) -> list:
        return self.cog_repo.list_by_status("active")

    def list_abandoned(self) -> list:
        return self.cog_repo.list_by_status("abandoned")

    def get(self, cognition_id: str):
        cog = self.cog_repo.get(cognition_id)
        if not cog:
            raise NotFoundError(f"Cognition {cognition_id} not found")
        return cog

    def create(self, title: str, content: str, source_text: str, *, commit: bool = True):
        return self.cog_repo.create(
            title=title, content=content, source_text=source_text, commit=commit
        )

    def update(self, cognition_id: str, title: str | None = None,
               content: str | None = None, source_text: str | None = None):
        self.get(cognition_id)  # ensure exists
        updates = {}
        if title is not None:
            updates["title"] = title
        if content is not None:
            updates["content"] = content
        if source_text is not None:
            updates["source_text"] = source_text
        updated = self.cog_repo.update(cognition_id, **updates)
        if not updated:
            raise NotFoundError(f"Cognition {cognition_id} not found")
        log.info("Cognition %s updated", cognition_id)
        return updated

    def abandon(self, cognition_id: str, reason: str):
        if not reason or len(reason.strip()) < 4:
            raise ReasonRequiredError("Abandon reason must be at least 4 characters")

        cog = self.get(cognition_id)
        if cog.status == "abandoned":
            raise StateConflictError("Cognition is already abandoned")

        now = datetime.now(timezone.utc)
        updated = self.cog_repo.update(
            cognition_id,
            status="abandoned",
            abandoned_reason=reason.strip(),
            abandoned_at=now,
        )
        log.info("Cognition %s abandoned", cognition_id)
        return updated

    def restore(self, cognition_id: str, reason: str):
        if not reason or len(reason.strip()) < 4:
            raise ReasonRequiredError("Restore reason must be at least 4 characters")

        cog = self.get(cognition_id)
        if cog.status == "active":
            raise StateConflictError("Cognition is already active")

        now = datetime.now(timezone.utc)
        abandoned_reason = cog.abandoned_reason or ""

        # §6.2.5: restore MUST be a single transaction:
        #   1) update cognition (status, restored_reason, restored_at)
        #   2) create the audit log with merged experience
        # Use commit=False on both writes, then a single session.commit().
        try:
            updated = self.cog_repo.update(
                cognition_id,
                status="active",
                restored_reason=reason.strip(),
                restored_at=now,
                commit=False,
            )

            merged_exp = format_restore_experience(abandoned_reason, reason.strip())
            self.log_repo.create(
                cognition_id=cognition_id,
                situation="(recovery audit)",
                analysis="",
                result="",
                experience=merged_exp,
                commit=False,
            )

            self.session.commit()
            self.session.refresh(updated)
        except Exception:
            # Roll back so we don't leave cognition active without its audit trail.
            self.session.rollback()
            raise

        log.info("Cognition %s restored", cognition_id)
        return updated

    def get_logs(self, cognition_id: str):
        self.get(cognition_id)  # ensure exists
        return self.log_repo.list_by_cognition(cognition_id)
