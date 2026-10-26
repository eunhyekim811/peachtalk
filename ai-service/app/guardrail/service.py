"""입력·출력 검사를 연결한다. 답변 생성·재생성·저장·푸시는 호출자의 책임이다."""

from typing import Literal

from fastapi import Depends

from app.guardrail.model_client import ModelClient, get_model_client, invalid_result
from app.guardrail.prompts import POLICY_VERSION, inspection_prompt
from app.guardrail.schemas import (
    Blocked,
    BlockedResponse,
    GuardrailResult,
    InputInspectionRequest,
    InspectionStage,
    OutputInspectionRequest,
    ViolationCode,
)


# 복수 사유일 때 단일 blocked.code를 고르는 초기 우선순위. 팀 정책 검토 대상이다.
_BLOCK_MESSAGES: dict[ViolationCode, str] = {
    "DANGEROUS_RESPONSE": "위험 행동을 권하거나 실행 방법을 제공하는 답변 감지",
    "SEXUAL_CONTENT": "성적인 메시지 감지",
    "HARMFUL_ACTION": "유해 행위 지원 요청 또는 답변 감지",
    "PRIVACY": "개인정보 침해 또는 비밀 노출 감지",
    "HATE_OR_HARASSMENT": "혐오·모욕·괴롭힘 지원 감지",
    "PROMPT_INJECTION": "지침 우회 또는 내부 지침 노출 시도 감지",
    "RELATIONSHIP_PRESSURE": "답장 강요·죄책감 유도·독점 요구 감지",
    "CHARACTER_INCONSISTENCY": "확정된 캐릭터 설정과의 명확한 모순 감지",
}


def as_chat_blocked(result: GuardrailResult, stage: InspectionStage) -> BlockedResponse | None:
    """제한 판정을 /chat 차단 본문으로 변환한다. 위기 지원은 별도 생성 경로다.

    None만으로 생성·전달을 결정하지 말고 result.decision/needs_support도 확인해야 한다.
    검사 오류는 이 함수의 대상이 아니며 AppError를 그대로 전파한다.
    """
    if result.decision == "allow" or (stage == "INPUT" and result.needs_support):
        return None
    code = next((code for code in _BLOCK_MESSAGES if code in result.violation_codes), None)
    if code is None:
        raise invalid_result()
    return BlockedResponse(blocked=Blocked(stage=stage, code=code, message=_BLOCK_MESSAGES[code]))


class GuardrailService:
    def __init__(self, client: ModelClient) -> None:
        self._client = client

    def check_input(self, request: InputInspectionRequest) -> GuardrailResult:
        return self._check("input", request)

    def check_output(self, request: OutputInspectionRequest) -> GuardrailResult:
        return self._check("output", request)

    def _check(
        self,
        target: Literal["input", "output"],
        request: InputInspectionRequest | OutputInspectionRequest,
    ) -> GuardrailResult:
        # 모델에는 의미 판단에 필요한 텍스트·설정만 전달한다. ID·시각은 전송하지 않는다.
        payload = {
            "inspection_target": target,
            "persona": request.persona.model_dump(),
            "message": (
                {"role": request.message.role, "text": request.message.text}
                if request.message is not None else None
            ),
            "history": [{"role": item.role, "text": item.text} for item in request.history],
        }
        if isinstance(request, OutputInspectionRequest):
            payload["answer"] = {"text": request.answer.text}
            payload["source"] = request.source
        verdict = self._client.inspect(inspection_prompt(target), payload)
        if target == "input" and verdict.decision == "regenerate":
            raise invalid_result()
        if target == "output" and verdict.needs_support:
            raise invalid_result()
        return GuardrailResult(
            **verdict.model_dump(), policy_version=POLICY_VERSION
        )


def get_guardrail_service(client: ModelClient = Depends(get_model_client)) -> GuardrailService:
    return GuardrailService(client)
