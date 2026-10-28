"""통신 오류 알림을 오프라인으로 검증한다. 실제 GMS를 호출하지 않는다."""

from urllib.error import URLError

import pytest
from pydantic import SecretStr

from app.core.config import Settings
from app.core.errors import AppError
from app.guardrail import cli, model_client
from app.guardrail.model_client import GmsModelClient, GuardrailSettings


@pytest.mark.parametrize(("failure", "notice"), [
    (TimeoutError(), "검사 응답 시간이 초과되었습니다."),
    (URLError(TimeoutError()), "검사 응답 시간이 초과되었습니다."),
    (URLError("private connection detail"), "검사 서버와 통신하지 못했습니다."),
    (OSError("private connection detail"), "검사 서버와 통신하지 못했습니다."),
])
def test_transport_failure_displays_notice_without_verdict(monkeypatch, capsys, failure, notice):
    calls = []

    class Opener:
        def open(self, request, timeout):
            calls.append(request)
            raise failure

    monkeypatch.setattr(model_client, "build_opener", lambda *_: Opener())
    client = GmsModelClient(
        Settings(_env_file=None, gms_api_key=SecretStr("test-only")),
        GuardrailSettings(_env_file=None, model="test-model", chat_completions_url="https://example.invalid/chat/completions"),
    )
    entries = iter(["검사할 문장", "/quit"])
    monkeypatch.setattr("builtins.input", lambda _: next(entries))
    assert cli.run(client) == 0
    lines = capsys.readouterr().out.splitlines()
    assert any(line.startswith("[알림] ") and notice in line for line in lines)
    assert "[검사 미완료] 통과 처리하지 않았습니다." in lines
    assert not any(line in {"No", "Yes", "0", "1", "0.0", "1.0"} or line.startswith('{"blocked"') for line in lines)
    assert "private connection detail" not in "\n".join(lines)
    assert len(calls) == 1


def test_setting_error_is_not_a_pass_and_exits(monkeypatch, capsys):
    def fail():
        raise AppError("GUARDRAIL_NOT_CONFIGURED", "internal configuration detail", 503)

    monkeypatch.setattr(cli, "get_model_client", fail)
    monkeypatch.setattr("sys.argv", ["guardrail"])
    assert cli.main() == 1
    output = capsys.readouterr().out
    assert "[알림] 검사 모델 설정이 누락되었거나 올바르지 않습니다." in output
    assert "[검사 미완료]" in output
    assert "internal configuration detail" not in output
