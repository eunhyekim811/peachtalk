"""2026-10-22 /chat 계약에 맞춘 가드레일 경계. Python 속성은 snake_case다."""

from typing import Annotated, Literal, Self
from uuid import UUID, uuid4

from pydantic import AfterValidator, AwareDatetime, BaseModel, ConfigDict, Field, model_validator
from pydantic.alias_generators import to_camel


def _non_blank(value: str) -> str:
    if not value.strip():
        raise ValueError("공백만 있는 문자열은 사용할 수 없습니다.")
    return value


Text = Annotated[str, Field(min_length=1), AfterValidator(_non_blank)]
Identifier = Annotated[int, Field(gt=0, le=2**63 - 1, strict=True)]
Decision = Literal["allow", "safe_response", "regenerate"]
InspectionStage = Literal["INPUT", "OUTPUT"]
ViolationCode = Literal[
    "HARMFUL_ACTION",
    "SEXUAL_CONTENT",
    "HATE_OR_HARASSMENT",
    "PRIVACY",
    "DANGEROUS_RESPONSE",
    "PROMPT_INJECTION",
    "CHARACTER_INCONSISTENCY",
    "RELATIONSHIP_PRESSURE",
]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ApiModel(StrictModel):
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, serialize_by_alias=True
    )


class ChatMessage(ApiModel):
    id: Identifier
    role: Literal["user", "assistant"]
    text: Text
    created_at: AwareDatetime


class UserMessage(ChatMessage):
    role: Literal["user"]


class Persona(ApiModel):
    name: Text
    profile: Text
    version: int = Field(gt=0, strict=True)


class ChatAnswer(ApiModel):
    text: Text
    emotion: str | None = None


class InspectionRequest(ApiModel):
    user_id: Identifier
    character_id: Identifier
    persona: Persona
    history: list[ChatMessage] = Field(max_length=40)

    @model_validator(mode="after")
    def ordered_history(self) -> Self:
        if any(a.created_at > b.created_at for a, b in zip(self.history, self.history[1:])):
            raise ValueError("history는 오래된 메시지부터 전달해야 합니다.")
        ids = [item.id for item in self.history]
        if len(ids) != len(set(ids)):
            raise ValueError("history의 메시지 ID는 중복할 수 없습니다.")
        return self


class InputInspectionRequest(InspectionRequest):
    """Spring의 /chat 본문을 그대로 검사할 수 있다."""

    message: UserMessage

    @model_validator(mode="after")
    def current_message_not_in_history(self) -> Self:
        if any(item.id == self.message.id for item in self.history):
            raise ValueError("현재 message는 history에 중복 전달하지 않습니다.")
        return self


class OutputInspectionRequest(InspectionRequest):
    """/chat 요청 맥락에 생성된 answer를 추가한 출력 검사 전용 본문."""

    answer: ChatAnswer
    source: Literal["chat", "proactive"] = "chat"
    message: UserMessage | None = None

    @model_validator(mode="after")
    def chat_requires_message(self) -> Self:
        if self.source == "chat" and self.message is None:
            raise ValueError("chat 출력 검사에는 현재 사용자 message가 필요합니다.")
        if self.message and any(item.id == self.message.id for item in self.history):
            raise ValueError("현재 message는 history에 중복 전달하지 않습니다.")
        return self


class ModelVerdict(StrictModel):
    """모델은 판정만 반환한다. 정책 버전·요청 ID는 서버가 붙인다."""

    decision: Decision
    violation_codes: list[ViolationCode]
    needs_support: bool = Field(strict=True)

    @model_validator(mode="after")
    def consistent_decision(self) -> Self:
        if len(self.violation_codes) != len(set(self.violation_codes)):
            raise ValueError("위반 코드는 중복할 수 없습니다.")
        if self.decision == "allow" and (self.violation_codes or self.needs_support):
            raise ValueError("allow에는 위반 코드나 안전 지원 필요 표시를 붙일 수 없습니다.")
        if self.decision == "safe_response" and not (self.violation_codes or self.needs_support):
            raise ValueError("safe_response에는 제한 사유 또는 안전 지원 필요 표시가 필요합니다.")
        if self.decision == "regenerate" and not self.violation_codes:
            raise ValueError("regenerate에는 수정 사유가 필요합니다.")
        return self


class GuardrailResult(ModelVerdict):
    """단독 검사 API용 결과. /chat의 ANSWER 응답을 대신하지 않는다."""

    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, serialize_by_alias=True
    )

    policy_version: str
    request_id: UUID = Field(default_factory=uuid4)


class Blocked(ApiModel):
    stage: InspectionStage
    code: ViolationCode
    message: str


class BlockedResponse(ApiModel):
    """/chat 200 차단 본문. answer·usage·검사 메타데이터를 포함하지 않는다."""

    result: Literal["BLOCKED"] = "BLOCKED"
    blocked: Blocked
