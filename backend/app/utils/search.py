from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.cognition import CognitionORM
from app.models.log import ReflectionLogORM


def search_cognitions(session: Session, keyword: str) -> list[CognitionORM]:
    """MVP: LIKE '%kw%' matching cognition.title OR any bound log's S/A/R/E.

    Returns only active cognitions, ordered by updated_at DESC.
    """
    kw = keyword.strip()
    if not kw:
        return []

    pattern = f"%{kw}%"

    # 1) Direct hit on title
    by_title = session.execute(
        select(CognitionORM.id).where(
            CognitionORM.user_id == settings.LOCAL_USER_ID,
            CognitionORM.status == "active",
            CognitionORM.title.like(pattern),
        )
    ).scalars().all()

    # 2) Reverse lookup: hit on log S/A/R/E → cognition_id
    by_log = session.execute(
        select(ReflectionLogORM.cognition_id).where(
            ReflectionLogORM.user_id == settings.LOCAL_USER_ID,
            or_(
                ReflectionLogORM.situation.like(pattern),
                ReflectionLogORM.analysis.like(pattern),
                ReflectionLogORM.result.like(pattern),
                ReflectionLogORM.experience.like(pattern),
            ),
        ).distinct()
    ).scalars().all()

    # 3) Merge, deduplicate, filter active
    ids = set(by_title) | set(by_log)
    if not ids:
        return []

    rows = session.execute(
        select(CognitionORM)
        .where(
            CognitionORM.id.in_(ids),
            CognitionORM.user_id == settings.LOCAL_USER_ID,
            CognitionORM.status == "active",
        )
        .order_by(CognitionORM.updated_at.desc())
    ).scalars().all()
    return list(rows)
