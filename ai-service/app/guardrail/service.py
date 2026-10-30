"""차단 여부·사유를 반환하고, 차단 시 준비된 공지를 덧붙인다."""

from fastapi import Depends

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

    def check_input(self, request: InputInspectionRequest, *, on_timing: TimingCallback | None = None) -> GuardrailResult:
        return self._check(request, on_timing=on_timing)

    def check_output(self, request: OutputInspectionRequest, *, on_timing: TimingCallback | None = None) -> GuardrailResult:
        return self._check(request, on_timing=on_timing)

    def _check(self, request: InspectionRequest, *, on_timing: TimingCallback | None = None) -> GuardrailResult:
        options = {"on_timing": on_timing} if on_timing is not None else {}
        verdict = self._client.inspect(TERM_DETECTION_PROMPT, build_inspection_payload(request.text), **options)
        return result_from_verdict(verdict)


def get_guardrail_service(client: ModelClient = Depends(get_model_client)) -> GuardrailService:
    return GuardrailService(client)
