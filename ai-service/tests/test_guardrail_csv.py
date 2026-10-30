"""가드레일 CSV의 판정·오류·누락값·동시 기록을 외부 호출 없이 검증한다."""

import csv
from concurrent.futures import ThreadPoolExecutor

import pytest

from app.core.errors import AppError
from app.guardrail.csv_report import get_csv_report
from app.guardrail.schemas import InputInspectionRequest, ModelVerdict, OutputInspectionRequest
from app.guardrail.service import GuardrailService


def test_csv_records_pass_block_and_error_with_guardrail_usage_only():
    class Client:
        model_name = "guardrail-test"
        calls = 0

        def inspect(self, prompt, payload, *, on_timing, on_usage):
            self.calls += 1
            on_timing({"connect_s": 0.1, "response_wait_s": 1.2, "request_total_s": 1.4, "connection_reused": False})
            if self.calls == 3:
                raise AppError("GUARDRAIL_TIMEOUT", "timeout", 504)
            on_usage({"prompt_tokens": 21, "completion_tokens": 4, "total_tokens": 25})
            return ModelVerdict(blocked=self.calls == 2, reason="모욕 표현" if self.calls == 2 else None)

    service = GuardrailService(Client())
    service.check_input(InputInspectionRequest(text="private-input"), turn_id="first")
    service.check_output(OutputInspectionRequest(text="private-output"), turn_id="first")
    with pytest.raises(AppError):
        service.check_input(InputInspectionRequest(text="another-input"), turn_id="second")
    report = get_csv_report()
    with report.path.open(encoding="utf-8-sig", newline="") as source:
        rows = list(csv.DictReader(source))
    assert [row["status"] for row in rows] == ["passed", "blocked", "error"]
    assert [row["blocked"] for row in rows] == ["false", "true", ""]
    assert rows[0]["turn_id"] == rows[1]["turn_id"] == "first"
    assert rows[1]["reason"] == "모욕 표현"
    assert rows[2]["error_code"] == "GUARDRAIL_TIMEOUT"
    assert rows[2]["prompt_tokens"] == ""  # No usage response was received.
    assert rows[0]["model"] == "guardrail-test" and rows[0]["total_tokens"] == "25"
    assert all(row["timestamp"].endswith("+09:00") for row in rows)
    assert "private-input" not in report.path.read_text(encoding="utf-8-sig")
    assert "private-output" not in report.path.read_text(encoding="utf-8-sig")


def test_parallel_append_has_single_header_and_one_row_per_record():
    report = get_csv_report()
    with ThreadPoolExecutor(max_workers=4) as workers:
        list(workers.map(lambda number: report.append({"turn_id": str(number), "phase": "input"}), range(20)))
    with report.path.open(encoding="utf-8-sig", newline="") as source:
        rows = list(csv.DictReader(source))
    assert len(rows) == 20
    assert {row["turn_id"] for row in rows} == {str(number) for number in range(20)}
    assert len({row["session_id"] for row in rows}) == 1


def test_csv_preserves_reason_as_text_instead_of_spreadsheet_formula():
    report = get_csv_report()
    report.append({"reason": '=HYPERLINK("https://example.invalid")'})
    with report.path.open(encoding="utf-8-sig", newline="") as source:
        row = next(csv.DictReader(source))
    assert row["reason"].startswith("'=")


def test_recording_failure_is_reported_without_changing_verdict(tmp_path, caplog):
    get_csv_report().path = tmp_path  # A directory cannot be opened as a CSV file.

    class Client:
        def inspect(self, *args, **kwargs):
            return ModelVerdict(blocked=True, reason="모욕 표현")

    result = GuardrailService(Client()).check_input(InputInspectionRequest(text="test"))
    assert result.blocked is True
    assert "가드레일 CSV 기록 실패" in caplog.text
