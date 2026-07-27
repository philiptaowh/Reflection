from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config import settings
from app.db import Base

if TYPE_CHECKING:
    from app.models.log import ReflectionLogORM


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CognitionORM(Base):
    __tablename__ = "cognitions"
    __table_args__ = (
        CheckConstraint("status IN ('active','abandoned')", name="ck_cognitions_status"),
        Index("idx_cognitions_user_status", "user_id", "status"),
        Index("idx_cognitions_user_updated", "user_id", "updated_at"),
        Index("idx_cognitions_user_title", "user_id", "title"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source_text: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")
    abandoned_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    restored_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    user_id: Mapped[str] = mapped_column(
        String(64), nullable=False, default=settings.LOCAL_USER_ID
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )
    abandoned_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    restored_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    logs: Mapped[list["ReflectionLogORM"]] = relationship(
        "ReflectionLogORM",
        back_populates="cognition",
        cascade="save-update, merge",
        lazy="selectin",
    )
