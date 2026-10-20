"""장기기억 처리 로직. 담당: 윤성용

라우터는 요청을 받아 여기로 넘기기만 한다. DB 작업과 규칙 검사는 여기서 한다.

현재 범위 (S15P31C109-77): 사건 생성, 활성 기억 조회, 사건 이력 조회.
정정·취소·삭제는 S15P31C109-78, 추출은 S15P31C109-79에서 추가한다.

규칙 (자세한 내용은 docs/memory-schema.md)
- 조회는 항상 user_id·character_id를 함께 조건으로 건다. 다른 사용자·캐릭터의 기억은 보이지 않는다.
- 남의 사건, 삭제된 사건, 없는 사건은 모두 같은 404로 답한다. 존재 여부를 드러내지 않기 위해서다.
- 응답의 시각은 설정 시간대(APP_TIMEZONE)로 바꿔 내보낸다. DB는 UTC로 돌려줄 수 있다.
"""

from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.memory.models import MemoryEvent, MemoryVersion
from app.memory.schemas import (
    MemoryEventCreate,
    MemoryEventHistory,
    MemoryEventList,
    MemoryFact,
    MemoryVersionItem,
)


@contextmanager
def _db_errors() -> Iterator[None]:
    """DB 연결 실패를 공통 오류(503)로 바꾼다. 그대로 두면 500이 되어 원인을 알 수 없다."""
    try:
        yield
    except OperationalError as exc:
        raise AppError(
            "DB_UNAVAILABLE",
            "DB에 연결할 수 없습니다. DB 실행 상태와 DATABASE_URL의 주소·포트를 확인하세요.",
            status_code=503,
        ) from exc


def _to_app_tz(value: datetime | None) -> datetime | None:
    """같은 순간을 설정 시간대로 표시한다. 예: 05:00Z → 14:00+09:00"""
    return value.astimezone(get_settings().tz) if value is not None else None


def _to_fact(event: MemoryEvent, version: MemoryVersion) -> MemoryFact:
    return MemoryFact(
        event_id=event.id,
        version_id=version.id,
        version=version.version,
        kind=event.kind,
        content=version.content,
        event_at=_to_app_tz(version.event_at),
        source_message_id=version.source_message_id,
        # 보류 중인 정정을 기록하는 곳이 아직 없다. S15P31C109-79에서 채운다.
        pending_review=False,
    )


def get_owned_event(session: Session, event_id: int, user_id: int, character_id: int) -> MemoryEvent:
    """이 사용자·캐릭터의, 삭제되지 않은 사건을 찾는다. 없으면 404.

    소유 확인을 꺼낸 뒤 비교하지 않고 조회 조건에 넣는다. 정정·취소(S15P31C109-78)에서도 쓴다.
    """
    event = session.scalar(
        select(MemoryEvent).where(
            MemoryEvent.id == event_id,
            MemoryEvent.user_id == user_id,
            MemoryEvent.character_id == character_id,
            MemoryEvent.is_deleted.is_(False),
        )
    )
    if event is None:
        raise AppError("MEMORY_EVENT_NOT_FOUND", "기억 사건을 찾을 수 없습니다.", status_code=404)
    return event


def create_event(session: Session, request: MemoryEventCreate) -> MemoryFact:
    """사건 1개와 첫 버전(v1, active)을 한 트랜잭션으로 저장한다."""
    with _db_errors():
        event = MemoryEvent(
            user_id=request.user_id,
            character_id=request.character_id,
            kind=request.kind,
            event_key=request.event_key,
            last_source_message_id=request.source_message_id,
        )
        version = MemoryVersion(
            version=1,
            content=request.content,
            event_at=request.event_at,
            status="active",
            source_message_id=request.source_message_id,
        )
        event.versions.append(version)
        session.add(event)
        session.flush()  # INSERT를 보내 id를 받는다. 아직 확정(commit)은 아니다.
        fact = _to_fact(event, version)
        session.commit()
    return fact


def list_active_events(session: Session, user_id: int, character_id: int) -> MemoryEventList:
    """삭제되지 않은 사건의 active 버전만 사건 생성 순서대로 돌려준다."""
    with _db_errors():
        rows = session.execute(
            select(MemoryEvent, MemoryVersion)
            .join(MemoryVersion, MemoryVersion.event_id == MemoryEvent.id)
            .where(
                MemoryEvent.user_id == user_id,
                MemoryEvent.character_id == character_id,
                MemoryEvent.is_deleted.is_(False),
                MemoryVersion.status == "active",
            )
            .order_by(MemoryEvent.id)
        ).all()
    return MemoryEventList(
        user_id=user_id,
        character_id=character_id,
        facts=[_to_fact(event, version) for event, version in rows],
    )


def get_event_history(
    session: Session, event_id: int, user_id: int, character_id: int
) -> MemoryEventHistory:
    """사건 하나의 전체 버전 이력 (version 오름차순)."""
    with _db_errors():
        event = get_owned_event(session, event_id, user_id, character_id)
        versions = [
            MemoryVersionItem(
                version_id=v.id,
                version=v.version,
                content=v.content,
                event_at=_to_app_tz(v.event_at),
                status=v.status,
                source_message_id=v.source_message_id,
                created_at=_to_app_tz(v.created_at),
            )
            for v in event.versions  # models.py에서 version 순으로 정렬해 둠
        ]
    return MemoryEventHistory(
        event_id=event.id,
        user_id=event.user_id,
        character_id=event.character_id,
        kind=event.kind,
        event_key=event.event_key,
        versions=versions,
    )
