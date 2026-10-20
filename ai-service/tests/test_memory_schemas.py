"""기억 입출력 형식 테스트. 면접 예시가 샘플 데이터 역할을 겸한다."""

from datetime import datetime, timezone, timedelta

import pytest
from pydantic import ValidationError

from app.memory.schemas import (
    ContextRequest,
    ExtractionResult,
    MemoryCandidate,
    MemoryContext,
    MemoryEventCreate,
    MemoryEventHistory,
    MemoryFact,
    MemoryVersionItem,
)

KST = timezone(timedelta(hours=9))


# --- 기억 후보 ---------------------------------------------------------------


def test_message_101_extracts_schedule_and_two_preferences() -> None:
    result = ExtractionResult(
        user_id=1,
        character_id=1,
        source_message_id=101,
        message_at=datetime(2026, 10, 12, 20, 0, tzinfo=KST),
        candidates=[
            MemoryCandidate(
                action="create",
                kind="schedule",
                content="10월 19일 오후 2시 피치회사 면접",
                event_key="interview:피치회사",
                event_at=datetime(2026, 10, 19, 14, 0, tzinfo=KST),
                confidence=0.95,
            ),
            MemoryCandidate(
                action="create",
                kind="preference",
                content="매운 음식을 잘 못 먹음",
                event_key="food:매운음식",
                confidence=0.9,
            ),
            MemoryCandidate(
                action="create",
                kind="preference",
                content="순한 로제 떡볶이는 좋아함",
                event_key="food:순한로제떡볶이",
                confidence=0.9,
            ),
        ],
    )

    assert len(result.candidates) == 3
    assert result.candidates[0].event_at.isoformat() == "2026-10-19T14:00:00+09:00"


def test_message_125_is_a_correction_targeting_existing_event() -> None:
    candidate = MemoryCandidate(
        action="correct",
        kind="schedule",
        content="면접이 10월 21일로 변경, 시간은 동일",
        event_key="interview:피치회사",
        event_at=datetime(2026, 10, 21, 14, 0, tzinfo=KST),
        target_event_id=1,
        confidence=0.9,
    )

    assert candidate.target_event_id == 1


def test_ambiguous_target_is_marked_for_review() -> None:
    candidate = MemoryCandidate(
        action="correct",
        kind="schedule",
        content="그 면접 21일로 변경",
        event_key="interview:?",
        event_at=datetime(2026, 10, 21, 14, 0, tzinfo=KST),
        target_event_id=1,
        confidence=0.4,
        needs_review=True,
        review_reason="활성 면접 사건이 2개(피치회사 1차·2차)라 대상을 특정할 수 없음",
    )

    assert candidate.needs_review is True


@pytest.mark.parametrize(
    ("fields", "expected_message"),
    [
        (
            {"action": "create", "kind": "schedule", "event_at": None},
            "schedule 후보에는 event_at이 필요합니다",
        ),
        (
            {"action": "correct", "kind": "preference", "target_event_id": None},
            "correct 후보에는 target_event_id가 필요합니다",
        ),
        (
            {"action": "create", "kind": "preference", "target_event_id": 1},
            "create 후보에는 target_event_id를 넣지 않습니다",
        ),
        (
            {"action": "create", "kind": "preference", "needs_review": True},
            "review_reason을 적어야 합니다",
        ),
        (
            {"action": "create", "kind": "preference", "confidence": 1.5},
            "less than or equal to 1",
        ),
        (
            {
                "action": "create",
                "kind": "schedule",
                "event_at": datetime(2026, 10, 19, 14, 0),  # 시간대 없음
            },
            "시간대가 있어야 합니다",
        ),
    ],
)
def test_invalid_candidates_are_rejected(fields: dict, expected_message: str) -> None:
    base = {"content": "x", "event_key": "k", "confidence": 0.9}

    with pytest.raises(ValidationError) as exc_info:
        MemoryCandidate(**{**base, **fields})

    assert expected_message in str(exc_info.value)


def test_unknown_field_is_rejected() -> None:
    # LLM이 정하지 않은 필드를 만들어 내면 조용히 무시하지 않고 거부한다.
    with pytest.raises(ValidationError):
        MemoryCandidate(
            action="create", kind="fact", content="x", event_key="k", confidence=0.9, extra="?"
        )


# --- 기억 Context --------------------------------------------------------------


def _fact(**overrides) -> MemoryFact:
    base = dict(
        event_id=1,
        version_id=4,
        version=2,
        kind="schedule",
        content="면접이 10월 21일로 변경, 시간은 동일",
        event_at=datetime(2026, 10, 21, 14, 0, tzinfo=KST),
        source_message_id=125,
    )
    return MemoryFact(**{**base, **overrides})


def test_context_request_defaults() -> None:
    request = ContextRequest(user_id=1, character_id=1, query="면접 끝나고 뭘 먹을까?")

    assert request.max_items == 10
    assert request.max_chars == 1500


def test_context_ok_with_facts() -> None:
    context = MemoryContext(status="ok", user_id=1, character_id=1, facts=[_fact()])

    assert context.facts[0].version_id == 4
    assert context.truncated is False


def test_context_empty_means_no_memory_not_failure() -> None:
    context = MemoryContext(status="empty", user_id=1, character_id=1)

    assert context.facts == []
    assert context.message is None


def test_context_unavailable_requires_reason() -> None:
    context = MemoryContext(
        status="unavailable", user_id=1, character_id=1, message="DB에 연결할 수 없습니다."
    )

    assert context.facts == []

    with pytest.raises(ValidationError):
        MemoryContext(status="unavailable", user_id=1, character_id=1)


def test_context_status_and_facts_must_agree() -> None:
    with pytest.raises(ValidationError):
        MemoryContext(status="ok", user_id=1, character_id=1, facts=[])

    with pytest.raises(ValidationError):
        MemoryContext(status="empty", user_id=1, character_id=1, facts=[_fact()])


def test_context_serializes_to_json_with_timezone() -> None:
    context = MemoryContext(status="ok", user_id=1, character_id=1, facts=[_fact()])

    payload = context.model_dump(mode="json")

    assert payload["facts"][0]["event_at"] == "2026-10-21T14:00:00+09:00"
    assert payload["status"] == "ok"


# --- 기억 저장·조회 (/memory/events) ---------------------------------------------


def _create(**overrides) -> MemoryEventCreate:
    base = dict(
        user_id=1,
        character_id=1,
        kind="schedule",
        event_key="interview:피치회사",
        content="10월 19일 오후 2시 피치회사 면접",
        event_at=datetime(2026, 10, 19, 14, 0, tzinfo=KST),
        source_message_id=101,
    )
    return MemoryEventCreate(**{**base, **overrides})


def test_create_schedule_from_message_101() -> None:
    request = _create()

    assert request.event_at.isoformat() == "2026-10-19T14:00:00+09:00"


def test_create_preference_without_event_at() -> None:
    request = _create(
        kind="preference", event_key="food:순한로제떡볶이", content="순한 로제 떡볶이는 좋아함", event_at=None
    )

    assert request.event_at is None


def test_create_strips_surrounding_spaces() -> None:
    request = _create(content="  10월 19일 오후 2시 피치회사 면접  ")

    assert request.content == "10월 19일 오후 2시 피치회사 면접"


@pytest.mark.parametrize(
    ("fields", "expected_message"),
    [
        ({"kind": "schedule", "event_at": None}, "schedule 기억에는 event_at이 필요합니다"),
        (
            {"kind": "preference", "event_at": datetime(2026, 10, 19, 14, 0, tzinfo=KST)},
            "preference 기억에는 event_at을 넣지 않습니다",
        ),
        ({"event_at": datetime(2026, 10, 19, 14, 0)}, "시간대가 있어야 합니다"),
        ({"content": "   "}, "at least 1 character"),
        ({"event_key": ""}, "at least 1 character"),
        ({"kind": "hobby"}, "Input should be 'schedule', 'preference' or 'fact'"),
        ({"user_id": 0}, "greater than 0"),
        ({"character_id": -1}, "greater than 0"),
        ({"source_message_id": 0}, "greater than 0"),
    ],
)
def test_invalid_create_requests_are_rejected(fields: dict, expected_message: str) -> None:
    with pytest.raises(ValidationError) as exc_info:
        _create(**fields)

    assert expected_message in str(exc_info.value)


def test_create_rejects_unknown_field() -> None:
    # 저장 경로에서 정하지 않은 값(예: status, version)을 호출 측이 지정하지 못하게 한다.
    with pytest.raises(ValidationError):
        _create(status="active")


def test_history_lists_versions_with_status() -> None:
    history = MemoryEventHistory(
        event_id=1,
        user_id=1,
        character_id=1,
        kind="schedule",
        event_key="interview:피치회사",
        versions=[
            MemoryVersionItem(
                version_id=1,
                version=1,
                content="10월 19일 오후 2시 피치회사 면접",
                event_at=datetime(2026, 10, 19, 14, 0, tzinfo=KST),
                status="superseded",
                source_message_id=101,
                created_at=datetime(2026, 10, 12, 20, 0, tzinfo=KST),
            ),
            MemoryVersionItem(
                version_id=4,
                version=2,
                content="면접이 10월 21일로 변경, 시간은 동일",
                event_at=datetime(2026, 10, 21, 14, 0, tzinfo=KST),
                status="active",
                source_message_id=125,
                created_at=datetime(2026, 10, 15, 21, 0, tzinfo=KST),
            ),
        ],
    )

    assert [v.status for v in history.versions] == ["superseded", "active"]

    with pytest.raises(ValidationError):
        MemoryVersionItem(**{**history.versions[0].model_dump(), "status": "deleted"})
