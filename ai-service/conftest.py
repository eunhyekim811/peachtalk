"""모의 검사 데이터가 실제 실행 CSV에 섞이지 않도록 테스트마다 기록 위치를 격리한다."""

import pytest


@pytest.fixture(autouse=True)
def isolated_guardrail_csv(tmp_path, monkeypatch):
    from app.guardrail import csv_report

    monkeypatch.setattr(csv_report, "_report", None)
    monkeypatch.setattr(csv_report, "REPORT_DIR", tmp_path / "guardrail-report")
    yield
