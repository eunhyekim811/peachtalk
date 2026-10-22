"""입력·출력 검사(가드레일) 모듈 API. 담당: 우희연

주소는 main.py에서 /guardrail 접두사로 연결된다.
입출력 형식은 schemas.py, 처리 로직은 service.py에 둔다.
"""

from fastapi import APIRouter, Depends

from app.guardrail.schemas import (
    BlockedResponse, GuardrailResult, InputInspectionRequest, OutputInspectionRequest,
)
from app.guardrail.service import GuardrailService, as_chat_blocked, get_guardrail_service

router = APIRouter()


@router.get("/ping")
def ping() -> dict[str, str]:
    """모듈 연결 확인용. 모델 접근 가능 여부를 보장하지 않는다."""
    return {"module": "guardrail"}


@router.post("/input", response_model=BlockedResponse | GuardrailResult)
def check_input(
    request: InputInspectionRequest,
    service: GuardrailService = Depends(get_guardrail_service),
) -> BlockedResponse | GuardrailResult:
    result = service.check_input(request)
    return as_chat_blocked(result, "INPUT") or result


@router.post("/output", response_model=BlockedResponse | GuardrailResult)
def check_output(
    request: OutputInspectionRequest,
    service: GuardrailService = Depends(get_guardrail_service),
) -> BlockedResponse | GuardrailResult:
    result = service.check_output(request)
    return as_chat_blocked(result, "OUTPUT") or result
