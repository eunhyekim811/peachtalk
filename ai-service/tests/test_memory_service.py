"""기억 저장·조회 로직 테스트 (S15P31C109-77). 실제 개발 DB를 쓰고, 끝나면 되돌린다.

면접 예시: 사용자 A가 캐릭터와 대화하며 메시지 101에서 일정 1개·취향 2개를 말한다.
"""

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.memory import service
from app.memory.models import MemoryEvent, MemoryVersion
from app.memory.schemas import MemoryEventCreate

KST = timezone(timedelta(hours=9))

# 개발 DB에 다른 데이터가 있어도 섞이지 않도록 쓰지 않을 만한 큰 ID를 쓴다.
USER_A = 990_001
USER_B = 990_002
CHAR_1 = 990_101
CHAR_2 = 990_102


def _message_101(user_id: int = USER_A, character_id: int = CHAR_1) -> list[MemoryEventCreate]:
    common = dict(user_id=user_id, character_id=character_id, source_message_id=101)
    return [
        MemoryEventCreate(
            **common,
            kind="schedule",
            event_key="interview:피치회사",
            content="10월 19일 오후 2시 피치회사 면접",
            event_at=datetime(2026, 10, 19, 14, 0, tzinfo=KST),
        ),
        MemoryEventCreate(**common, kind="preference", event_key="food:매운음식", content="매운 음식을 잘 못 먹음"),
        MemoryEventCreate(
            **common, kind="preference", event_key="food:순한로제떡볶이", content="순한 로제 떡볶이는 좋아함"
        ),
    ]


def _save_message_101(session: Session, **owner) -> list[int]:
    return [service.create_event(session, request).event_id for request in _message_101(**owner)]


# --- 저장 -----------------------------------------------------------------------


def test_create_event_saves_first_active_version(db_session: Session) -> None:
    fact = service.create_event(db_session, _message_101()[0])

    assert fact.version == 1
    assert fact.kind == "schedule"
    assert fact.source_message_id == 101
    assert fact.pending_review is False

    event = db_session.get(MemoryEvent, fact.event_id)
    assert event.last_source_message_id == 101
    assert event.is_deleted is False
    assert [(v.version, v.status) for v in event.versions] == [(1, "active")]


def test_event_at_is_shown_in_app_timezone_after_db_round_trip(db_session: Session) -> None:
    service.create_event(db_session, _message_101()[0])

    fact = service.list_active_events(db_session, USER_A, CHAR_1).facts[0]

    # 개발 DB는 UTC로 돌려준다. 응답은 같은 순간을 설정 시간대(기본 Asia/Seoul)로 표시해야 한다.
    assert fact.event_at.isoformat() == "2026-10-19T14:00:00+09:00"


def test_app_timezone_setting_changes_display_not_moment(
    db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    service.create_event(db_session, _message_101()[0])
    monkeypatch.setattr(get_settings(), "app_timezone", "UTC")

    fact = service.list_active_events(db_session, USER_A, CHAR_1).facts[0]

    assert fact.event_at.isoformat() == "2026-10-19T05:00:00+00:00"
    assert fact.event_at == datetime(2026, 10, 19, 14, 0, tzinfo=KST)


# --- 활성 조회 --------------------------------------------------------------------


def test_message_101_gives_three_active_memories(db_session: Session) -> None:
    _save_message_101(db_session)

    result = service.list_active_events(db_session, USER_A, CHAR_1)

    assert [f.kind for f in result.facts] == ["schedule", "preference", "preference"]
    assert [f.content for f in result.facts][1:] == ["매운 음식을 잘 못 먹음", "순한 로제 떡볶이는 좋아함"]


def test_other_user_or_character_sees_nothing(db_session: Session) -> None:
    _save_message_101(db_session)

    assert service.list_active_events(db_session, USER_B, CHAR_1).facts == []
    assert service.list_active_events(db_session, USER_A, CHAR_2).facts == []


def test_deleted_event_and_non_active_versions_are_excluded(db_session: Session) -> None:
    interview_id, spicy_id, rose_id = _save_message_101(db_session)
    # 정정·삭제 로직은 -78에서 만든다. 여기서는 DB 상태를 직접 바꿔 조회 조건만 확인한다.
    db_session.get(MemoryEvent, spicy_id).is_deleted = True
    db_session.get(MemoryEvent, interview_id).versions[0].status = "cancelled"
    db_session.flush()

    result = service.list_active_events(db_session, USER_A, CHAR_1)

    assert [f.event_id for f in result.facts] == [rose_id]


# --- 이력 조회 --------------------------------------------------------------------


def test_history_lists_versions_in_order(db_session: Session) -> None:
    interview_id = _save_message_101(db_session)[0]
    # 정정 로직(-78) 전이므로 v2를 직접 넣어 정렬만 확인한다.
    event = db_session.get(MemoryEvent, interview_id)
    event.versions[0].status = "superseded"
    db_session.flush()
    db_session.add(
        MemoryVersion(
            event_id=interview_id,
            version=2,
            content="면접이 10월 21일로 변경, 시간은 동일",
            event_at=datetime(2026, 10, 21, 14, 0, tzinfo=KST),
            status="active",
            source_message_id=125,
        )
    )
    db_session.flush()
    db_session.expire(event)

    history = service.get_event_history(db_session, interview_id, USER_A, CHAR_1)

    assert history.event_key == "interview:피치회사"
    assert [(v.version, v.status, v.source_message_id) for v in history.versions] == [
        (1, "superseded", 101),
        (2, "active", 125),
    ]


@pytest.mark.parametrize(
    "case",
    ["other_user", "other_character", "deleted", "missing"],
)
def test_history_hides_events_that_are_not_yours(db_session: Session, case: str) -> None:
    interview_id = _save_message_101(db_session)[0]
    user_id, character_id, event_id = USER_A, CHAR_1, interview_id
    if case == "other_user":
        user_id = USER_B
    elif case == "other_character":
        character_id = CHAR_2
    elif case == "deleted":
        db_session.get(MemoryEvent, interview_id).is_deleted = True
        db_session.flush()
    else:
        event_id = interview_id + 1_000_000

    with pytest.raises(AppError) as exc_info:
        service.get_event_history(db_session, event_id, user_id, character_id)

    assert exc_info.value.code == "MEMORY_EVENT_NOT_FOUND"
    assert exc_info.value.status_code == 404


# --- DB 장애 (실제 DB 불필요) --------------------------------------------------------


def test_db_down_becomes_503_not_500() -> None:
    # 포트 1은 아무도 듣지 않으므로 연결이 바로 거부된다.
    engine = create_engine("postgresql+psycopg://x:x@127.0.0.1:1/x", connect_args={"connect_timeout": 3})
    with Session(engine) as session, pytest.raises(AppError) as exc_info:
        service.list_active_events(session, USER_A, CHAR_1)

    assert exc_info.value.code == "DB_UNAVAILABLE"
    assert exc_info.value.status_code == 503
