"""Yes는 고정 공지를 반환하고 No는 통과시킨다. 답변 생성은 하지 않는다."""

import json
import unicodedata
from functools import lru_cache
from pathlib import Path

from fastapi import Depends

from app.core.errors import AppError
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


def _normalized_term(text: str) -> str:
    return "".join(char for char in unicodedata.normalize("NFKC", text).casefold() if char.isalnum())


@lru_cache
def _standalone_blocked_terms() -> frozenset[str]:
    try:
        config = json.loads(Path(__file__).with_name("blocked_terms.json").read_text(encoding="utf-8"))
        terms = config["standalone_blocked_terms"]
        if not isinstance(terms, list) or not terms or any(
            not isinstance(term, str) or not _normalized_term(term) for term in terms
        ):
            raise ValueError("invalid standalone terms")
        return frozenset(_normalized_term(term) for term in terms)
    except (OSError, UnicodeError, ValueError, KeyError, TypeError):
        raise AppError("GUARDRAIL_NOT_CONFIGURED", "로컬 검사 기준을 읽을 수 없습니다.", 503) from None


def standalone_block_result(text: str) -> GuardrailResult | None:
    """단독 지정 표현만 로컬 차단한다. 문장 안의 부분 일치는 모델이 검사한다."""
    if _normalized_term(text) in _standalone_blocked_terms():
        return GuardrailResult(blocked=True, message=DETECTION_NOTICE)
    return None


class GuardrailService:
    def __init__(self, client: ModelClient) -> None:
        self._client = client

    def check_input(self, request: InputInspectionRequest) -> GuardrailResult:
        return self._check(request)

    def check_output(self, request: OutputInspectionRequest) -> GuardrailResult:
        return self._check(request)

    def _check(self, request: InspectionRequest) -> GuardrailResult:
        local_result = standalone_block_result(request.text)
        if local_result is not None:
            return local_result
        verdict = self._client.inspect(TERM_DETECTION_PROMPT, request.text)
        return result_from_verdict(verdict)


def get_guardrail_service(client: ModelClient = Depends(get_model_client)) -> GuardrailService:
    return GuardrailService(client)
