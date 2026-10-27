"""Yes는 고정 공지를 반환하고 No는 통과시킨다. 답변 생성은 하지 않는다."""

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


def result_from_verdict(verdict: ModelVerdict) -> GuardrailResult:
    blocked = verdict.root == "Yes"
    return GuardrailResult(blocked=blocked, message=DETECTION_NOTICE if blocked else None)


class GuardrailService:
    def __init__(self, client: ModelClient) -> None:
        self._client = client

    def check_input(self, request: InputInspectionRequest) -> GuardrailResult:
        return self._check(request)

    def check_output(self, request: OutputInspectionRequest) -> GuardrailResult:
        return self._check(request)

    def _check(self, request: InspectionRequest) -> GuardrailResult:
        verdict = self._client.inspect(TERM_DETECTION_PROMPT, request.text)
        return result_from_verdict(verdict)


def get_guardrail_service(client: ModelClient = Depends(get_model_client)) -> GuardrailService:
    return GuardrailService(client)
