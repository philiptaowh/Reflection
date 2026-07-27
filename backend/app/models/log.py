from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config import settings
from app.db import Base

if TYPE_CHECKING:
    from app.models.cognition import CognitionORM


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ReflectionLogORM(Base):
    __tablename__ = "reflection_logs"
    __table_args__ = (
        Index("idx_logs_user_cognition_created", "user_id", "cognition_id", "created_at"),
        Index("idx_logs_user_cognition", "user_id", "cognition_id"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    cognition_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("cognitions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    situation: Mapped[str] = mapped_column(Text, nullable=False)
    analysis: Mapped[str] = mapped_column(Text, nullable=False)
    result: Mapped[str] = mapped_column(Text, nullable=False)
    experience: Mapped[str | None] = mapped_column(Text, nullable=True)
    user_id: Mapped[str] = mapped_column(
        String(64), nullable=False, default=settings.LOCAL_USER_ID
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    cognition: Mapped["CognitionORM"] = relationship(
        "CognitionORM", back_populates="logs"
    )
