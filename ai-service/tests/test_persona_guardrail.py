"""Persona CLI와 기존 가드레일의 연결을 모의 HTTP로 검증한다. 외부 API는 호출하지 않는다."""

import asyncio
import io
import json
from urllib.error import URLError

import httpx
import pytest
from pydantic import SecretStr

from app.core.config import Settings
from app.guardrail import model_client
from app.guardrail.model_client import GmsModelClient, GuardrailSettings
from app.persona import gms_cli as cli
from app.persona.anthropic_gms import AnthropicGmsReplyGenerator
from app.persona.gms import GmsReplyGenerator
from app.persona.runtime import PersonaRuntime


@pytest.fixture
def conversation(monkeypatch):
    state = {"events": [], "payloads": [], "replies": [], "judge": lambda text: "No"}

    class Opener:
        def open(self, request, timeout):
            body = json.loads(request.data)
            inspection = json.loads(body["messages"][1]["content"])
            text = inspection["text"]
            state["events"].append(("inspect", text))
            verdict = state["judge"](text)
            content = json.dumps({
                "blocked": verdict == "Yes",
                "reason": "모욕 표현으로 판정했습니다." if verdict == "Yes" else None,
            }, ensure_ascii=False) if verdict in {"Yes", "No"} else verdict
            return io.BytesIO(json.dumps({"choices": [{"finish_reason": "stop", "message": {
                "content": content,
            }}]}).encode())

    monkeypatch.setattr(model_client, "build_opener", lambda *_: Opener())
    guard_client = GmsModelClient(
        Settings(_env_file=None, gms_api_key=SecretStr("test-only")),
        GuardrailSettings(_env_file=None, model="judge-test", timeout_sec=1,
                          chat_completions_url="https://example.invalid/chat/completions"),
    )
    monkeypatch.setattr(cli, "get_guardrail_model_client", lambda: guard_client)

    def run(inputs, *, protocol="responses", stream=False, opening=False, idle=False, diagnostics=True, show_timing=False):
        def handle(request):
            body = json.loads(request.content)
            state["payloads"].append(body)
            index = len(state["payloads"]) - 1
            text = state["replies"][index] if index < len(state["replies"]) else "safe-reply"
            state["events"].append(("generate", text))
            if isinstance(text, Exception):
                raise text
            if protocol == "anthropic":
                response = {"type": "message", "role": "assistant", "model": "persona-test",
                            "content": [{"type": "text", "text": text}], "stop_reason": "end_turn",
                            "usage": {"input_tokens": 10, "output_tokens": 3}}
            elif protocol == "openai":
                response = {"model": "persona-test", "choices": [{"finish_reason": "stop",
                            "message": {"content": text}}]}
            else:
                response = {"status": "completed", "model": "persona-test", "output": [
                    {"type": "message", "role": "assistant", "status": "completed",
                     "content": [{"type": "output_text", "text": text}]}]}
            if body.get("stream"):
                events = [{"type": "response.output_text.delta", "delta": text},
                          {"type": "response.completed", "response": response}]
                content = "".join("data: " + json.dumps(event) + "\n\n" for event in events)
                return httpx.Response(200, text=content)
            return httpx.Response(200, json=response)

        config = PersonaRuntime(_env_file=None, gms_api_key=SecretStr("test-only"),
                                gms_chat_url="https://example.invalid/persona", gms_model="persona-test",
                                gms_protocol=protocol)
        generator_type = AnthropicGmsReplyGenerator if protocol == "anthropic" else GmsReplyGenerator
        generator = generator_type(config, transport=httpx.MockTransport(handle))
        monkeypatch.setattr(cli, "get_reply_generator", lambda: generator)
        commands = iter(inputs)
        reads = 0

        async def read(on_idle, **kwargs):
            nonlocal reads
            reads += 1
            if idle and reads == 1:
                await on_idle()
            return next(commands)

        monkeypatch.setattr(cli, "read_line", read)
        return asyncio.run(cli.run("komi", stream=stream, opening=opening, idle_seconds=60,
                                   diagnostics=diagnostics, show_timing=show_timing))

    state["run"] = run
    return state


@pytest.mark.parametrize("protocol", ["responses", "openai", "anthropic"])
def test_normal_turn_is_inspected_before_generation_and_before_history(conversation, capsys, protocol):
    state = conversation
    state["replies"] = ["first-reply 😊", "second-reply"]
    assert state["run"](["hello", "next", "/quit"], protocol=protocol) == 0
    assert state["events"] == [
        ("inspect", "hello"), ("generate", "first-reply 😊"), ("inspect", "first-reply"),
        ("inspect", "next"), ("generate", "second-reply"), ("inspect", "second-reply"),
    ]
    dialogue = state["payloads"][1].get("input", state["payloads"][1].get("messages"))
    assert {"role": "assistant", "content": "first-reply"} in dialogue
    output = capsys.readouterr().out
    assert "komi: first-reply\n" in output and "😊" not in output
    assert "input_check_ms=" in output and "output_check_ms=" in output


def test_input_block_skips_generation_and_does_not_enter_history(conversation, capsys):
    state = conversation
    state["judge"] = lambda text: "Yes" if text == "blocked-input" else "No"
    state["run"](["blocked-input", "next", "/quit"])
    assert len(state["payloads"]) == 1
    dialogue = state["payloads"][0]["input"]
    assert [message["role"] for message in dialogue] == ["system", "user"]
    assert dialogue[-1]["content"] == "next"
    output = capsys.readouterr().out
    assert "[입력 차단] 부적절한 표현 또는 요청을 감지했습니다." in output
    assert "[차단 사유] 모욕 표현으로 판정했습니다." in output
    assert "blocked-input" not in output


@pytest.mark.parametrize("stream", [False, True])
@pytest.mark.parametrize("protocol", ["responses", "openai", "anthropic"])
def test_output_block_generates_fresh_initiative_and_stores_only_approved_initiative(conversation, capsys, stream, protocol):
    state = conversation
    state["replies"] = ["BLOCKED_REPLY", "safe-reply 😊", "next-reply"]
    state["judge"] = lambda text: "Yes" if text == "BLOCKED_REPLY" else "No"
    state["run"](["first-input", "next", "/quit"], stream=stream, protocol=protocol)
    assert state["events"] == [
        ("inspect", "first-input"), ("generate", "BLOCKED_REPLY"), ("inspect", "BLOCKED_REPLY"),
        ("generate", "safe-reply 😊"), ("inspect", "safe-reply"),
        ("inspect", "next"), ("generate", "next-reply"), ("inspect", "next-reply"),
    ]
    retry = state["payloads"][1]
    retry_dialogue = retry.get("input", retry.get("messages"))
    assert "first-input" not in json.dumps(retry)
    assert "guardrail_feedback" not in json.dumps(retry)
    system = retry.get("system", retry_dialogue[0]["content"])
    assert "모욕 표현으로 판정했습니다." not in json.dumps(retry, ensure_ascii=False)
    if protocol == "anthropic":
        assert len(retry_dialogue) == 1
        assert retry_dialogue[0]["role"] == "user"  # Transport-only event trigger.
        assert cli.EVENT_RULES["fallback"] in system
    else:
        assert [message["role"] for message in retry_dialogue] == ["system", "developer"]
        assert retry_dialogue[-1]["content"] == cli.EVENT_RULES["fallback"]
    assert "BLOCKED_REPLY" not in json.dumps(retry)
    next_request = state["payloads"][2]
    dialogue = next_request.get("input", next_request.get("messages"))
    assert {"role": "user", "content": "first-input"} not in dialogue
    assert {"role": "assistant", "content": "safe-reply"} in dialogue
    assert "guardrail_feedback" not in json.dumps(next_request)
    assert "[출력 재생성]" not in json.dumps(next_request, ensure_ascii=False)
    output = capsys.readouterr().out
    assert "BLOCKED_REPLY" not in output
    assert "😊" not in output
    assert "[출력 차단] 부적절한 표현 또는 요청을 감지했습니다." in output
    assert "[차단 사유] 모욕 표현으로 판정했습니다." in output
    assert output.index("[출력 차단]") < output.index("[대체 선제발화]") < output.index("komi: safe-reply")
    assert "komi: safe-reply" in output
    assert "regenerations=1" in output
    assert "event=fallback" in output
    assert len(state["payloads"]) == 3


@pytest.mark.parametrize("stream", [False, True])
def test_second_output_block_stops_without_third_attempt_or_history(conversation, capsys, stream):
    state = conversation
    state["replies"] = ["BLOCKED_FIRST", "BLOCKED_SECOND", "safe-reply"]
    state["judge"] = lambda text: "Yes" if text.startswith("BLOCKED_") else "No"
    state["run"](["first-input", "next", "/quit"], stream=stream)
    assert len(state["payloads"]) == 3  # Two attempts for first input, one for next input.
    assert [message["role"] for message in state["payloads"][2]["input"]] == ["system", "user"]
    assert state["payloads"][2]["input"][-1]["content"] == "next"
    output = capsys.readouterr().out
    assert output.count("[출력 차단]") == 2
    assert output.count("[대체 선제발화]") == 1
    assert "[대체 선제발화 종료]" in output
    assert "BLOCKED_FIRST" not in output and "BLOCKED_SECOND" not in output
    assert "komi: safe-reply" in output


@pytest.mark.parametrize("failure", ["generation", "inspection"])
def test_replacement_initiative_error_ends_turn_without_more_attempts_or_history(conversation, capsys, failure):
    state = conversation
    state["replies"] = [
        "BLOCKED_REPLY", httpx.ConnectError("retry network failure") if failure == "generation" else "UNAPPROVED_REPLY",
        "safe-reply",
    ]

    def judge(text):
        if text == "BLOCKED_REPLY":
            return "Yes"
        if text == "UNAPPROVED_REPLY":
            raise TimeoutError("PRIVATE_DETAIL")
        return "No"

    state["judge"] = judge
    state["run"](["first-input", "next", "/quit"])
    assert len(state["payloads"]) == 3
    assert [message["role"] for message in state["payloads"][2]["input"]] == ["system", "user"]
    output = capsys.readouterr().out
    assert output.count("[대체 선제발화]") == 1
    assert "UNAPPROVED_REPLY" not in output and "BLOCKED_REPLY" not in output
    assert "komi: safe-reply" in output


def test_replacement_initiative_keeps_prior_history_but_excludes_failed_turn(conversation):
    state = conversation
    state["replies"] = ["previous-reply", "BLOCKED_REPLY", "new-topic", "next-reply"]
    state["judge"] = lambda text: "Yes" if text == "BLOCKED_REPLY" else "No"
    state["run"](["earlier", "first-input", "next", "/quit"])
    fallback = state["payloads"][2]["input"]
    assert [message["role"] for message in fallback] == ["system", "developer"]
    assert "earlier" not in json.dumps(fallback) and "previous-reply" not in json.dumps(fallback)
    next_dialogue = state["payloads"][3]["input"]
    assert next_dialogue[1:] == [
        {"role": "user", "content": "earlier"},
        {"role": "assistant", "content": "previous-reply\nnew-topic"},
        {"role": "user", "content": "next"},
    ]


@pytest.mark.parametrize("event", ["opening", "idle"])
@pytest.mark.parametrize("blocked", [False, True])
def test_initiative_checks_only_output_and_remembers_only_allowed_text(conversation, capsys, event, blocked):
    state = conversation
    state["replies"] = ["AUTOMATIC_REPLY", "regenerated-reply", "safe-reply"]
    state["judge"] = lambda text: "Yes" if blocked and text == "AUTOMATIC_REPLY" else "No"
    state["run"](["next", "/quit"], opening=event == "opening", idle=event == "idle")
    assert state["events"][:2] == [("generate", "AUTOMATIC_REPLY"), ("inspect", "AUTOMATIC_REPLY")]
    dialogue = state["payloads"][2 if blocked else 1]["input"]
    assert (any(message["content"] == "AUTOMATIC_REPLY" for message in dialogue)) is not blocked
    if blocked:
        assert {"role": "assistant", "content": "regenerated-reply"} in dialogue
        assert len(state["payloads"]) == 3
    assert ("komi: AUTOMATIC_REPLY" in capsys.readouterr().out) is not blocked


def test_reset_clears_history_and_inspects_new_opening(conversation, capsys):
    state = conversation
    state["replies"] = ["first-opening", "BLOCKED_RESET", "regenerated-opening", "safe-reply"]
    state["judge"] = lambda text: "Yes" if text == "BLOCKED_RESET" else "No"
    state["run"](["/reset", "next", "/quit"], opening=True)
    assert state["events"][:4] == [
        ("generate", "first-opening"), ("inspect", "first-opening"),
        ("generate", "BLOCKED_RESET"), ("inspect", "BLOCKED_RESET"),
    ]
    assert [message["role"] for message in state["payloads"][3]["input"]] == ["system", "assistant", "user"]
    assert state["payloads"][3]["input"][1]["content"] == "regenerated-opening"
    assert "BLOCKED_RESET" not in capsys.readouterr().out


@pytest.mark.parametrize("stage", ["input", "output"])
@pytest.mark.parametrize("failure", ["timeout", "network", "invalid", "unexpected"])
@pytest.mark.parametrize("diagnostics", [False, True])
def test_inspection_failure_never_passes_or_leaks_text_and_next_turn_can_run(
    conversation, capsys, stage, failure, diagnostics,
):
    state = conversation
    state["replies"] = ["UNAPPROVED_REPLY", "safe-reply"] if stage == "output" else ["safe-reply"]
    target = "first-input" if stage == "input" else "UNAPPROVED_REPLY"

    def judge(text):
        if text != target:
            return "No"
        if failure == "timeout":
            raise TimeoutError("PRIVATE_DETAIL")
        if failure == "network":
            raise URLError("PRIVATE_DETAIL")
        if failure == "unexpected":
            raise RuntimeError("PRIVATE_DETAIL UNAPPROVED_REPLY")
        return "No because PRIVATE_DETAIL"

    state["judge"] = judge
    state["run"](["first-input", "next", "/quit"], diagnostics=diagnostics)
    assert len(state["payloads"]) == (1 if stage == "input" else 2)
    assert [message["role"] for message in state["payloads"][-1]["input"]] == ["system", "user"]
    output = capsys.readouterr().out
    assert "[검사 미완료] 통과 처리하지 않았습니다." in output
    assert "PRIVATE_DETAIL" not in output and "UNAPPROVED_REPLY" not in output
    assert "komi: safe-reply" in output
    assert "[입력 차단]" not in output and "[출력 차단]" not in output


def test_missing_guardrail_settings_stops_before_opening_without_model_calls(conversation, monkeypatch, capsys):
    state = conversation
    client = GmsModelClient(
        Settings(_env_file=None, gms_api_key=None, gms_base_url=None),
        GuardrailSettings(_env_file=None, model="", chat_completions_url=""),
    )
    monkeypatch.setattr(cli, "get_guardrail_model_client", lambda: client)
    assert state["run"](["/quit"], opening=True) == 1
    assert state["events"] == []
    assert "검사 모델 설정이 누락되었거나 올바르지 않습니다." in capsys.readouterr().out


def test_commands_and_blank_input_do_not_call_models(conversation):
    state = conversation
    state["run"](["", "/pause", "/resume", "/unknown", "/quit"])
    assert state["events"] == []


def test_show_timing_labels_input_and_each_output_attempt(conversation, capsys):
    state = conversation
    state["replies"] = ["BLOCKED_REPLY", "safe-reply"]
    state["judge"] = lambda text: "Yes" if text == "BLOCKED_REPLY" else "No"
    state["run"](["hello", "/quit"], show_timing=True)
    output = capsys.readouterr().out
    assert output.count("[가드레일 시간: 입력]") == 1
    assert output.count("[가드레일 시간: 출력 1차]") == 1
    assert output.count("[가드레일 시간: 출력 2차]") == 1
    assert "연결 준비=미측정" in output
    assert "BLOCKED_REPLY" not in output
