from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.cognition import CognitionORM


class CognitionRepository:
    """Data access for cognitions. Every query MUST filter by user_id."""

    def __init__(self, session: Session):
        self.session = session

    def list_by_status(self, status: str) -> list[CognitionORM]:
        return self.session.execute(
            select(CognitionORM)
            .where(
                CognitionORM.user_id == settings.LOCAL_USER_ID,
                CognitionORM.status == status,
            )
            .order_by(CognitionORM.updated_at.desc())
        ).scalars().all()

    def get(self, cognition_id: str) -> CognitionORM | None:
        return self.session.execute(
            select(CognitionORM)
            .where(
                CognitionORM.user_id == settings.LOCAL_USER_ID,
                CognitionORM.id == cognition_id,
            )
        ).scalar_one_or_none()

    def create(self, title: str, content: str, source_text: str,
               status: str = "active",
               commit: bool = True) -> CognitionORM:
        cog = CognitionORM(
            title=title,
            content=content,
            source_text=source_text,
            status=status,
            user_id=settings.LOCAL_USER_ID,
        )
        self.session.add(cog)
        self.session.flush()
        if commit:
            self.session.commit()
            self.session.refresh(cog)
        return cog

    def update(self, cognition_id: str, *,
               commit: bool = True, **kwargs) -> CognitionORM | None:
        cog = self.get(cognition_id)
        if not cog:
            return None
        for key, value in kwargs.items():
            if value is not None and hasattr(cog, key):
                setattr(cog, key, value)
        self.session.flush()
        if commit:
            self.session.commit()
            self.session.refresh(cog)
        return cog

    def count_by_status(self, status: str) -> int:
        from sqlalchemy import func
        return self.session.execute(
            select(func.count(CognitionORM.id))
            .where(
                CognitionORM.user_id == settings.LOCAL_USER_ID,
                CognitionORM.status == status,
            )
        ).scalar_one()
