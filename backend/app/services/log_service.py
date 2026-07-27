import logging

from sqlalchemy.orm import Session

from app.exceptions import (
    EmptyModeExperienceRequiredError,
    NotFoundError,
    RequiredFieldError,
)
from app.repositories.cognition_repo import CognitionRepository
from app.repositories.log_repo import LogRepository
from app.utils.state_machine import build_source_snapshot

log = logging.getLogger(__name__)


class LogService:
    def __init__(self, session: Session):
        self.session = session
        self.cog_repo = CognitionRepository(session)
        self.log_repo = LogRepository(session)

    def list_all(self):
        return self.log_repo.list_all()

    def list_by_cognition(self, cognition_id: str):
        return self.log_repo.list_by_cognition(cognition_id)

    def get(self, log_id: str):
        log_obj = self.log_repo.get(log_id)
        if not log_obj:
            raise NotFoundError(f"Log {log_id} not found")
        return log_obj

    def create_with_cognition(self, cognition_id: str, situation: str,
                              analysis: str, result: str,
                              experience: str | None = None, *, commit: bool = True):
        # Validate cognition exists
        cog = self.cog_repo.get(cognition_id)
        if not cog:
            raise NotFoundError(f"Cognition {cognition_id} not found")

        log_obj = self.log_repo.create(
            cognition_id=cognition_id,
            situation=situation,
            analysis=analysis,
            result=result,
            experience=experience,
            commit=commit,
        )
        log.info("Log %s created (bound to cognition %s)", log_obj.id, cognition_id)
        return log_obj

    def create_new_cognition(self, situation: str, analysis: str,
                             result: str, experience: str,
                             cognition_title: str, *, commit: bool = True):
        if not experience or not experience.strip():
            raise EmptyModeExperienceRequiredError(
                "Experience is required in new_cognition mode"
            )

        title = (cognition_title or "").strip()
        if not title:
            # Defense-in-depth: schema validator already enforces non-empty,
            # but service layer mirrors the contract for direct callers/tests.
            raise RequiredFieldError(
                "cognition_title is required in new_cognition mode"
            )

        # §6.2.7: cognition + log must commit as a single transaction.
        # Use commit=False on both repos, then a single session.commit().
        try:
            source_text = build_source_snapshot(situation, analysis, result)

            # 1) Create cognition (deferred commit)
            cog = self.cog_repo.create(
                title=title[:120],
                content=experience.strip(),
                source_text=source_text,
                status="active",
                commit=False,
            )

            # 2) Create log with empty experience (already promoted to cognition)
            log_obj = self.log_repo.create(
                cognition_id=cog.id,
                situation=situation,
                analysis=analysis,
                result=result,
                experience="",
                commit=False,
            )

            # Single transactional commit
            if commit:
                self.session.commit()
                self.session.refresh(cog)
                self.session.refresh(log_obj)
            else:
                self.session.flush()
        except Exception:
            # §6.2.7: rollback so half-baked cognition doesn't leave orphan row
            self.session.rollback()
            raise

        log.info(
            "New cognition %s and log %s created (new_cognition mode)",
            cog.id, log_obj.id,
        )
        return log_obj

    def update(self, log_id: str, situation: str | None = None,
               analysis: str | None = None, result: str | None = None,
               experience: str | None = None):
        self.get(log_id)  # ensure exists
        updates = {}
        if situation is not None:
            updates["situation"] = situation
        if analysis is not None:
            updates["analysis"] = analysis
        if result is not None:
            updates["result"] = result
        if experience is not None:
            updates["experience"] = experience
        updated = self.log_repo.update(log_id, **updates)
        log.info("Log %s updated", log_id)
        return updated

    def delete(self, log_id: str):
        self.get(log_id)  # ensure exists
        self.log_repo.delete(log_id)
        log.info("Log %s deleted", log_id)
