"""기억 저장·조회 로직 테스트 (S15P31C109-77, -146에서 v3 열로 맞춤). 실제 개발 DB를 쓰고, 끝나면 되돌린다.

면접 예시: 사용자 A가 캐릭터와 대화하며 메시지 101에서 일정 1개·취향 2개를 말한다.
"""

from datetime import date, datetime, time, timezone

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.memory import service
from app.memory.models import MemoryEvent, MemoryVersion
from app.memory.schemas import EvidenceItem, MemoryEventCreate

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
            event_date=date(2026, 10, 19),
            event_time=time(14, 0),
            evidence=[EvidenceItem(role="user", quote="10월 19일 오후 2시에 피치회사 면접이 있어")],
        ),
        MemoryEventCreate(**common, kind="preference", event_key="food:매운음식", content="매운 음식을 잘 못 먹음"),
        MemoryEventCreate(
            **common, kind="preference", event_key="food:순한로제떡볶이", content="순한 로제 떡볶이는 좋아함"
        ),
    ]


def _save_message_101(session: Session, **owner) -> list[int]:
    return [service.create_event(session, request).event_id for request in _message_101(**owner)]


# --- 저장 -----------------------------------------------------------------------


def test_create_event_saves_first_current_version(db_session: Session) -> None:
    fact = service.create_event(db_session, _message_101()[0])

    assert fact.version == 1
    assert fact.kind == "schedule"
    assert fact.event_state == "scheduled"
    assert fact.source_message_id == 101
    assert fact.pending_review is False

    event = db_session.get(MemoryEvent, fact.event_id)
    assert event.last_source_message_id == 101
    assert event.deleted_at is None
    assert event.pending_review is False
    assert [(v.version, v.version_status, v.event_state) for v in event.versions] == [(1, "current", "scheduled")]
    assert event.versions[0].evidence == [{"role": "user", "quote": "10월 19일 오후 2시에 피치회사 면접이 있어"}]


def test_event_date_and_time_come_back_unchanged_after_db_round_trip(db_session: Session) -> None:
    service.create_event(db_session, _message_101()[0])

    fact = service.list_active_events(db_session, USER_A, CHAR_1).facts[0]

    # 벽시계 값이라 시간대 변환이 없다. 넣은 그대로 나와야 한다.
    assert fact.event_date == date(2026, 10, 19)
    assert fact.event_time == time(14, 0)


def test_app_timezone_setting_does_not_change_event_date_time(
    db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    service.create_event(db_session, _message_101()[0])
    monkeypatch.setattr(get_settings(), "app_timezone", "UTC")

    fact = service.list_active_events(db_session, USER_A, CHAR_1).facts[0]

    # v2의 event_at은 시간대에 따라 05:00Z로 바뀌었지만, 벽시계 값은 설정과 무관하다.
    assert fact.event_date == date(2026, 10, 19)
    assert fact.event_time == time(14, 0)


def test_schedule_without_time_keeps_event_time_none(db_session: Session) -> None:
    request = MemoryEventCreate(
        user_id=USER_A,
        character_id=CHAR_1,
        source_message_id=102,
        kind="schedule",
        event_key="trip:부산",
        content="10월 25일 부산 여행",
        event_date=date(2026, 10, 25),
    )

    fact = service.create_event(db_session, request)

    assert fact.event_date == date(2026, 10, 25)
    assert fact.event_time is None  # 임의 시각으로 채우지 않는다
    assert fact.event_state == "scheduled"


def test_non_schedule_has_no_event_state(db_session: Session) -> None:
    fact = service.create_event(db_session, _message_101()[1])

    assert fact.event_date is None
    assert fact.event_time is None
    assert fact.event_state is None


def test_episode_kind_is_accepted(db_session: Session) -> None:
    request = MemoryEventCreate(
        user_id=USER_A,
        character_id=CHAR_1,
        source_message_id=152,
        kind="episode",
        event_key="nickname:전자레인지",
        content="사용자가 면접 긴장을 데워 주겠다는 농담 뒤 캐릭터를 전자레인지라고 부르기로 함",
        evidence=[
            EvidenceItem(role="assistant", quote="전자레인지가 돼서 데워 줄게"),
            EvidenceItem(role="user", quote="그럼 넌 이제 전자레인지야"),
        ],
    )

    fact = service.create_event(db_session, request)

    assert fact.kind == "episode"
    assert fact.event_state is None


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


def test_deleted_event_and_superseded_versions_are_excluded(db_session: Session) -> None:
    interview_id, spicy_id, rose_id = _save_message_101(db_session)
    # 정정·삭제 로직은 -78·-147에서 만든다. 여기서는 DB 상태를 직접 바꿔 조회 조건만 확인한다.
    db_session.get(MemoryEvent, spicy_id).deleted_at = datetime.now(timezone.utc)
    db_session.get(MemoryEvent, interview_id).versions[0].version_status = "superseded"
    db_session.flush()

    result = service.list_active_events(db_session, USER_A, CHAR_1)

    assert [f.event_id for f in result.facts] == [rose_id]


def test_cancelled_schedule_stays_active_with_its_state(db_session: Session) -> None:
    interview_id = _save_message_101(db_session)[0]
    # 취소는 삭제가 아니다. current 버전의 event_state만 cancelled가 된다(-78에서 새 버전으로 구현).
    db_session.get(MemoryEvent, interview_id).versions[0].event_state = "cancelled"
    db_session.flush()

    result = service.list_active_events(db_session, USER_A, CHAR_1)

    interview = next(f for f in result.facts if f.event_id == interview_id)
    assert interview.event_state == "cancelled"
    assert interview.event_date == date(2026, 10, 19)  # 회상용으로 날짜는 남는다


def test_pending_review_flag_is_passed_through(db_session: Session) -> None:
    interview_id = _save_message_101(db_session)[0]
    db_session.get(MemoryEvent, interview_id).pending_review = True
    db_session.flush()

    result = service.list_active_events(db_session, USER_A, CHAR_1)

    assert [f.pending_review for f in result.facts] == [True, False, False]


# --- 이력 조회 --------------------------------------------------------------------


def test_history_lists_versions_in_order(db_session: Session) -> None:
    interview_id = _save_message_101(db_session)[0]
    # 정정 로직(-78) 전이므로 v2를 직접 넣어 정렬만 확인한다.
    event = db_session.get(MemoryEvent, interview_id)
    event.versions[0].version_status = "superseded"
    db_session.flush()
    db_session.add(
        MemoryVersion(
            event_id=interview_id,
            version=2,
            content="10월 21일 오후 2시 피치회사 면접",
            event_date=date(2026, 10, 21),
            event_time=time(14, 0),  # "시간은 그대로" 승계
            version_status="current",
            event_state="scheduled",
            source_message_id=125,
        )
    )
    db_session.flush()
    db_session.expire(event)

    history = service.get_event_history(db_session, interview_id, USER_A, CHAR_1)

    assert history.event_key == "interview:피치회사"
    assert history.pending_review is False
    assert [(v.version, v.version_status, v.event_state, v.event_date, v.source_message_id) for v in history.versions] == [
        (1, "superseded", "scheduled", date(2026, 10, 19), 101),
        (2, "current", "scheduled", date(2026, 10, 21), 125),
    ]
    assert history.versions[0].evidence == [
        EvidenceItem(role="user", quote="10월 19일 오후 2시에 피치회사 면접이 있어")
    ]
    assert history.versions[1].evidence is None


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
        db_session.get(MemoryEvent, interview_id).deleted_at = datetime.now(timezone.utc)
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
