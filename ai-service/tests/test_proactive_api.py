import json
from contextlib import asynccontextmanager, nullcontext
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.guardrail.schemas import DETECTION_NOTICE, GuardrailResult
from app.guardrail.service import get_guardrail_service
from app.memory.schemas import MemoryFact, ProactiveCheck
from app.persona import proactive_router
from app.persona.chat_service import get_chat_generator
from main import app


@pytest.fixture
def setup_proactive(monkeypatch):
    @asynccontextmanager
    async def connection():
        yield

    generator = SimpleNamespace(
        settings=SimpleNamespace(chat_timeout_seconds=25, tz=ZoneInfo("Asia/Seoul")),
        connection=connection,
        generate_result=AsyncMock(return_value=SimpleNamespace(text=json.dumps({
            "result": "MESSAGE", "message": {"text": "면접 준비는 좀 어때?", "emotion": "worried"},
        }))),
    )
    guardrail = Mock()
    guardrail.check_output.return_value = GuardrailResult(blocked=False, reason=None)
    memory = Mock(return_value=ProactiveCheck(
        status="ready", user_id=1, character_id=2, unfinished_jobs=False,
        pending_review=False, checked_at=datetime.now(ZoneInfo("Asia/Seoul")),
    ))
    session = object()
    monkeypatch.setattr(proactive_router, "get_engine", lambda: None)
    monkeypatch.setattr(proactive_router, "Session", lambda _: nullcontext(session))
    monkeypatch.setattr(proactive_router, "check_proactive", memory)
    monkeypatch.setitem(app.dependency_overrides, get_chat_generator, lambda: generator)
    monkeypatch.setitem(app.dependency_overrides, get_guardrail_service, lambda: guardrail)
    body = {
        "userId": 1, "characterId": 2,
        "history": [{"id": 3, "role": "user", "text": "면접이 걱정돼.", "createdAt": "2026-11-10T09:00:00+09:00"}],
        "persona": {"name": "아야", "profile": "팬과 일상을 이야기하는 캐릭터", "version": 1},
        "trigger": {"type": "IDLE", "idleHours": 0},
    }
    return body, generator, guardrail, memory


def test_idle_message_checks_only_output(setup_proactive):
    body, generator, guardrail, memory = setup_proactive
    response = TestClient(app).post("/proactive", json=body)

    assert response.status_code == 200
    assert response.json() == {"result": "MESSAGE", "message": {"text": "면접 준비는 좀 어때?", "emotion": "worried"}}
    assert memory.call_args.kwargs["version_id"] is None
    assert "면접이 걱정돼." in generator.generate_result.await_args.args[0][-1]["content"]
    guardrail.check_input.assert_not_called()
    assert guardrail.check_output.call_args.args[0].text == "면접 준비는 좀 어때?"


def test_schedule_passes_version_and_skips_stale_plan(setup_proactive):
    body, generator, guardrail, memory = setup_proactive
    body["trigger"] = {"type": "SCHEDULE", "eventId": 8, "versionId": 9}
    memory.return_value = memory.return_value.model_copy(update={"status": "stale", "reason": "일정 취소"})

    response = TestClient(app).post("/proactive", json=body)

    assert response.json() == {"result": "SKIP", "reason": "일정 취소"}
    assert memory.call_args.kwargs["version_id"] == 9
    generator.generate_result.assert_not_awaited()
    guardrail.check_output.assert_not_called()


def test_pending_memory_skips_generation(setup_proactive):
    body, generator, _, memory = setup_proactive
    memory.return_value = memory.return_value.model_copy(update={"status": "hold", "unfinished_jobs": True})

    assert TestClient(app).post("/proactive", json=body).json() == {"result": "SKIP", "reason": "기억 처리 중"}
    generator.generate_result.assert_not_awaited()


def test_schedule_prompt_uses_only_requested_event_version(setup_proactive):
    body, generator, _, memory = setup_proactive
    body["trigger"] = {"type": "SCHEDULE", "eventId": 8, "versionId": 9}
    scheduled = MemoryFact(
        event_id=8, version_id=9, version=1, kind="schedule", content="면접",
        event_date="2026-11-10", event_state="scheduled", source_message_id=3,
    )
    other = scheduled.model_copy(update={"event_id": 10, "version_id": 11, "content": "시험"})
    memory.return_value = memory.return_value.model_copy(update={"facts": [scheduled, other]})

    assert TestClient(app).post("/proactive", json=body).json()["result"] == "MESSAGE"
    prompt = generator.generate_result.await_args.args[0][-1]["content"]
    facts = json.loads(prompt.split("\n", 1)[1])["scheduled_events"]
    assert [fact["content"] for fact in facts] == ["면접"]

    memory.return_value = memory.return_value.model_copy(update={"facts": [other]})
    assert TestClient(app).post("/proactive", json=body).json()["result"] == "SKIP"
    assert generator.generate_result.await_count == 1


def test_model_can_skip_without_output_inspection(setup_proactive):
    body, generator, guardrail, _ = setup_proactive
    generator.generate_result.return_value.text = '{"result":"SKIP","reason":"이어갈 화제 없음"}'

    assert TestClient(app).post("/proactive", json=body).json() == {"result": "SKIP", "reason": "이어갈 화제 없음"}
    guardrail.check_output.assert_not_called()


def test_output_guardrail_returns_blocked(setup_proactive):
    body, _, guardrail, _ = setup_proactive
    guardrail.check_output.return_value = GuardrailResult(blocked=True, reason="차단", message=DETECTION_NOTICE)

    assert TestClient(app).post("/proactive", json=body).json() == {
        "result": "BLOCKED", "blocked": {"stage": "OUTPUT", "code": "CONTENT_BLOCKED", "message": DETECTION_NOTICE},
    }


def test_invalid_history_uses_shared_422_contract(setup_proactive):
    body, _, _, memory = setup_proactive
    body["history"] = [{**body["history"][0], "id": index} for index in range(1, 42)]

    response = TestClient(app).post("/proactive", json=body)

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"
    memory.assert_not_called()
