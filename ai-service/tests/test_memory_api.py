"""기억 저장·조회 API 테스트 (S15P31C109-77). HTTP 요청·응답 모양과 상태 코드를 확인한다.

규칙 자체는 test_memory_service.py에서 확인한다. 여기서는 주소·검증·직렬화·오류 형식을 본다.
실제 개발 DB를 쓰고, 끝나면 되돌린다.
"""

from collections.abc import Iterator
from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.db import get_session
from main import app

USER_A = 990_001
USER_B = 990_002
CHAR_1 = 990_101

MESSAGE_101 = [
    {
        "kind": "schedule",
        "event_key": "interview:피치회사",
        "content": "10월 19일 오후 2시 피치회사 면접",
        "event_at": "2026-10-19T14:00:00+09:00",
    },
    {"kind": "preference", "event_key": "food:매운음식", "content": "매운 음식을 잘 못 먹음"},
    {"kind": "preference", "event_key": "food:순한로제떡볶이", "content": "순한 로제 떡볶이는 좋아함"},
]


@pytest.fixture
def client(db_session: Session) -> Iterator[TestClient]:
    """API가 테스트용 세션(끝나면 되돌림)을 쓰도록 바꿔 끼운다."""
    app.dependency_overrides[get_session] = lambda: db_session
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.pop(get_session, None)


def _post_message_101(client: TestClient, user_id: int = USER_A) -> list[dict]:
    created = []
    for item in MESSAGE_101:
        body = {"user_id": user_id, "character_id": CHAR_1, "source_message_id": 101, **item}
        response = client.post("/memory/events", json=body)
        assert response.status_code == 201, response.json()
        created.append(response.json())
    return created


def test_save_message_101_then_list_three_memories(client: TestClient) -> None:
    created = _post_message_101(client)

    response = client.get("/memory/events", params={"user_id": USER_A, "character_id": CHAR_1})

    assert response.status_code == 200
    body = response.json()
    assert [f["event_id"] for f in body["facts"]] == [c["event_id"] for c in created]
    assert [f["kind"] for f in body["facts"]] == ["schedule", "preference", "preference"]
    # DB를 거쳐도 설정 시간대(기본 Asia/Seoul)로 나가고, 저장 직후 응답과 표기가 같아야 한다.
    assert created[0]["event_at"] == "2026-10-19T14:00:00+09:00"
    assert body["facts"][0]["event_at"] == "2026-10-19T14:00:00+09:00"
    assert body["facts"][1]["event_at"] is None


def test_other_user_gets_empty_list_not_error(client: TestClient) -> None:
    _post_message_101(client)

    response = client.get("/memory/events", params={"user_id": USER_B, "character_id": CHAR_1})

    assert response.status_code == 200
    assert response.json() == {"user_id": USER_B, "character_id": CHAR_1, "facts": []}


def test_history_of_own_event(client: TestClient) -> None:
    interview = _post_message_101(client)[0]

    response = client.get(
        f"/memory/events/{interview['event_id']}/versions",
        params={"user_id": USER_A, "character_id": CHAR_1},
    )

    assert response.status_code == 200
    versions = response.json()["versions"]
    assert [(v["version"], v["status"], v["source_message_id"]) for v in versions] == [(1, "active", 101)]
    assert versions[0]["event_at"] == "2026-10-19T14:00:00+09:00"
    assert datetime.fromisoformat(versions[0]["created_at"]).utcoffset().total_seconds() == 9 * 3600


def test_history_of_someone_elses_event_is_404(client: TestClient) -> None:
    interview = _post_message_101(client)[0]

    response = client.get(
        f"/memory/events/{interview['event_id']}/versions",
        params={"user_id": USER_B, "character_id": CHAR_1},
    )

    assert response.status_code == 404
    assert response.json() == {"code": "MEMORY_EVENT_NOT_FOUND", "message": "기억 사건을 찾을 수 없습니다."}


@pytest.mark.parametrize(
    ("method", "url", "kwargs"),
    [
        # 일정인데 시각 없음
        (
            "post",
            "/memory/events",
            {"json": {"user_id": USER_A, "character_id": CHAR_1, "source_message_id": 101,
                      "kind": "schedule", "event_key": "k", "content": "면접"}},
        ),
        # 호출 측이 상태를 정하려 함
        (
            "post",
            "/memory/events",
            {"json": {"user_id": USER_A, "character_id": CHAR_1, "source_message_id": 101,
                      **MESSAGE_101[1], "status": "active"}},
        ),
        ("get", "/memory/events", {"params": {"user_id": USER_A}}),  # character_id 빠짐
        ("get", "/memory/events", {"params": {"user_id": 0, "character_id": CHAR_1}}),
        ("get", "/memory/events/0/versions", {"params": {"user_id": USER_A, "character_id": CHAR_1}}),
        ("get", "/memory/events/abc/versions", {"params": {"user_id": USER_A, "character_id": CHAR_1}}),
    ],
)
def test_bad_requests_are_422_in_common_format(client: TestClient, method: str, url: str, kwargs: dict) -> None:
    response = getattr(client, method)(url, **kwargs)

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert set(body) == {"code", "message"}
