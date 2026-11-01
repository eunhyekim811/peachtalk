"""차단 여부·사유를 반환하고, 차단 시 준비된 공지를 덧붙인다."""

from time import perf_counter
from typing import Callable
from uuid import uuid4

from fastapi import Depends

from app.core.errors import AppError
from app.guardrail.csv_report import get_csv_report
from app.guardrail.model_client import ModelClient, get_model_client
from app.guardrail.prompts import TERM_DETECTION_PROMPT
from app.guardrail.schemas import (
    DETECTION_NOTICE,
    GuardrailResult,
    InputInspectionRequest,
    InspectionRequest,
    ModelVerdict,
    OutputInspectionRequest,
)
from app.guardrail.term_candidates import build_inspection_payload
from app.guardrail.timing import TimingCallback


def result_from_verdict(verdict: ModelVerdict) -> GuardrailResult:
    return GuardrailResult(
        blocked=verdict.blocked, reason=verdict.reason,
        message=DETECTION_NOTICE if verdict.blocked else None,
    )


class GuardrailService:
    def __init__(self, client: ModelClient) -> None:
        self._client = client

    def check_input(
        self, request: InputInspectionRequest, *, on_timing: TimingCallback | None = None,
        on_usage: Callable[[dict[str, int]], None] | None = None, turn_id: str | None = None,
    ) -> GuardrailResult:
        return self._check(request, "input", on_timing=on_timing, on_usage=on_usage, turn_id=turn_id)

    def check_output(
        self, request: OutputInspectionRequest, *, on_timing: TimingCallback | None = None,
        on_usage: Callable[[dict[str, int]], None] | None = None, turn_id: str | None = None,
    ) -> GuardrailResult:
        return self._check(request, "output", on_timing=on_timing, on_usage=on_usage, turn_id=turn_id)

    def _check(self, request: InspectionRequest, phase: str, *, on_timing, on_usage, turn_id) -> GuardrailResult:
        started = perf_counter()
        timings, usage = {}, {}
        result = None
        error_code = None

        def collect_timing(values):
            timings.update(values)
            if on_timing is not None:
                on_timing(values)

        def collect_usage(values):
            usage.update(values)
            if on_usage is not None:
                on_usage(values)

        try:
            verdict = self._client.inspect(
                TERM_DETECTION_PROMPT, build_inspection_payload(request.text),
                on_timing=collect_timing, on_usage=collect_usage,
            )
            result = result_from_verdict(verdict)
            return result
        except BaseException as error:
            error_code = error.code if isinstance(error, AppError) else (
                "GUARDRAIL_INTERRUPTED" if isinstance(error, (KeyboardInterrupt, SystemExit))
                else "GUARDRAIL_UNEXPECTED_ERROR"
            )
            raise
        finally:
            get_csv_report().append({
                "turn_id": turn_id or uuid4().hex, "phase": phase,
                "model": getattr(self._client, "model_name", ""),
                "status": "error" if result is None else "blocked" if result.blocked else "passed",
                "blocked": result.blocked if result is not None else None,
                "reason": result.reason if result is not None else None, "error_code": error_code,
                "inspection_total_s": perf_counter() - started, **timings, **usage,
            })


def get_guardrail_service(client: ModelClient = Depends(get_model_client)) -> GuardrailService:
    return GuardrailService(client)
