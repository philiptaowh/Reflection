from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.log import ReflectionLogORM


class LogRepository:
    """Data access for reflection logs. Every query MUST filter by user_id."""

    def __init__(self, session: Session):
        self.session = session

    def list_all(self) -> list[ReflectionLogORM]:
        return self.session.execute(
            select(ReflectionLogORM)
            .where(ReflectionLogORM.user_id == settings.LOCAL_USER_ID)
            .order_by(ReflectionLogORM.created_at.desc())
        ).scalars().all()

    def list_by_cognition(self, cognition_id: str) -> list[ReflectionLogORM]:
        return self.session.execute(
            select(ReflectionLogORM)
            .where(
                ReflectionLogORM.user_id == settings.LOCAL_USER_ID,
                ReflectionLogORM.cognition_id == cognition_id,
            )
            .order_by(ReflectionLogORM.created_at.desc())
        ).scalars().all()

    def get(self, log_id: str) -> ReflectionLogORM | None:
        return self.session.execute(
            select(ReflectionLogORM)
            .where(
                ReflectionLogORM.user_id == settings.LOCAL_USER_ID,
                ReflectionLogORM.id == log_id,
            )
        ).scalar_one_or_none()

    def create(self, cognition_id: str, situation: str, analysis: str,
               result: str, experience: str | None = None,
               commit: bool = True) -> ReflectionLogORM:
        log = ReflectionLogORM(
            cognition_id=cognition_id,
            situation=situation,
            analysis=analysis,
            result=result,
            experience=experience,
            user_id=settings.LOCAL_USER_ID,
        )
        self.session.add(log)
        self.session.flush()
        if commit:
            self.session.commit()
            self.session.refresh(log)
        return log

    def update(self, log_id: str, *,
               commit: bool = True, **kwargs) -> ReflectionLogORM | None:
        log = self.get(log_id)
        if not log:
            return None
        for key, value in kwargs.items():
            if value is not None and hasattr(log, key):
                setattr(log, key, value)
        self.session.flush()
        if commit:
            self.session.commit()
            self.session.refresh(log)
        return log

    def delete(self, log_id: str, *, commit: bool = True) -> bool:
        log = self.get(log_id)
        if not log:
            return False
        self.session.delete(log)
        self.session.flush()
        if commit:
            self.session.commit()
        return True
