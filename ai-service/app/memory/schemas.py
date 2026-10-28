"""장기기억 모듈의 입출력 형식 (Pydantic).

DB 테이블(models.py)이 "저장하는 모양"이라면 여기는 "주고받는 모양"이다.

- 기억 후보(MemoryCandidate, ExtractionResult): LLM 추출 결과 → 저장 로직 입력
- 기억 Context(ContextRequest, MemoryContext): 기억 모듈 → 페르소나 모듈 (답변 생성 입력)
- 기억 저장·조회(MemoryEventCreate, MemoryEventList, MemoryEventHistory): /memory/events API 입출력

형식·근거·정책 검증 중 "형식"을 여기서 맡는다. 근거·정책 검증은 service에서 한다.
설계 배경은 docs/memory-schema.md, 페르소나 쪽 계약은 docs/memory-context-contract.md 참고.

날짜·시각 규칙
- 일정의 날짜·시각은 event_date(date) + event_time(time | None)이다. 서비스 시간대(APP_TIMEZONE)의
  벽시계 값이라 시간대 표기가 없고, 변환 없이 그대로 저장·반환한다. JSON에서는 "2026-10-19", "14:00".
- 시각을 말하지 않은 일정은 event_time이 None이다. 시각만 있고 날짜가 없는 값은 거부한다.
- schedule이 아닌 기억에는 event_date·event_time·event_state를 넣지 않는다.
- 발화 시각(message_at)은 "그 순간"이므로 시간대가 있는 datetime이다. 일정 값과 혼동하지 않는다.
"""

from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer, field_validator, model_validator

MemoryKind = Literal["schedule", "preference", "fact", "episode"]
CandidateAction = Literal["create", "correct", "cancel", "done", "delete"]
ContextStatus = Literal["ok", "empty", "unavailable"]
VersionStatus = Literal["current", "superseded"]
EventState = Literal["scheduled", "cancelled", "done"]
EvidenceRole = Literal["user", "assistant"]


def _require_timezone(value: datetime) -> datetime:
    if value.tzinfo is None:
        raise ValueError("발화 시각에는 시간대가 있어야 합니다. 예: 2026-10-12T20:00:00+09:00")
    return value


def _check_event_date_time(kind: str, event_date: date | None, event_time: time | None) -> None:
    """일정 날짜·시각의 공통 규칙. '날짜 필수' 여부는 호출하는 쪽이 따로 본다."""
    if event_time is not None and event_date is None:
        raise ValueError("event_time만 있고 event_date가 없습니다. 시각만 아는 일정은 저장하지 않습니다.")
    if kind != "schedule" and (event_date is not None or event_time is not None):
        raise ValueError(f"{kind} 기억에는 event_date·event_time을 넣지 않습니다.")


def _hhmm(value: time | None) -> str | None:
    """JSON에서 시각은 "14:00"으로 내보낸다. 사용자는 초 단위로 일정을 말하지 않는다."""
    return value.strftime("%H:%M") if value is not None else None


class EvidenceItem(BaseModel):
    """content의 한 부분을 뒷받침하는 발화 하나. 사연(episode)은 캐릭터 발화도 들어간다."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    role: EvidenceRole
    quote: str = Field(min_length=1, max_length=500)


# ---------------------------------------------------------------------------
# 기억 후보: LLM 추출 결과
# ---------------------------------------------------------------------------


class MemoryCandidate(BaseModel):
    """사용자 메시지 하나에서 추출한 기억 후보 하나."""

    model_config = ConfigDict(extra="forbid")

    action: CandidateAction = Field(
        description="create: 새 사건 / correct·cancel·done·delete: 기존 사건(target_event_id)에 적용"
    )
    kind: MemoryKind
    content: str = Field(min_length=1, max_length=500, description="자연어 사실")
    event_key: str = Field(
        min_length=1, max_length=100, description="후보 검색용 힌트. 사건 확정 근거가 아니다"
    )
    event_date: date | None = Field(default=None, description="일정이면 필수. 서비스 시간대 벽시계 날짜")
    event_time: time | None = Field(default=None, description="사용자가 시각을 말했을 때만")
    target_event_id: int | None = Field(
        default=None,
        description="correct·cancel·done·delete일 때 대상 사건 ID. 서버가 소유 범위를 검증한다",
    )
    evidence: list[EvidenceItem] = Field(default_factory=list, description="근거 발화 (역할: 인용)")
    confidence: float = Field(ge=0.0, le=1.0, description="추출 확신도 0~1")
    needs_review: bool = Field(
        default=False, description="대상 사건이 모호하거나 확신이 낮아 자동 반영하지 않음"
    )
    review_reason: str | None = Field(default=None, max_length=300)

    @model_validator(mode="after")
    def _check_rules(self) -> "MemoryCandidate":
        _check_event_date_time(self.kind, self.event_date, self.event_time)
        if self.kind == "schedule" and self.action in ("create", "correct") and self.event_date is None:
            raise ValueError("schedule 후보에는 event_date가 필요합니다.")
        if self.action in ("cancel", "done") and self.kind != "schedule":
            raise ValueError("cancel·done은 schedule 후보에만 쓸 수 있습니다.")
        if self.action in ("correct", "cancel", "done", "delete") and self.target_event_id is None:
            raise ValueError(f"{self.action} 후보에는 target_event_id가 필요합니다.")
        if self.action == "create" and self.target_event_id is not None:
            raise ValueError("create 후보에는 target_event_id를 넣지 않습니다.")
        if self.needs_review and not self.review_reason:
            raise ValueError("needs_review가 true면 review_reason을 적어야 합니다.")
        return self


class ExtractionResult(BaseModel):
    """메시지 하나에 대한 추출 결과 전체."""

    model_config = ConfigDict(extra="forbid")

    user_id: int
    character_id: int
    source_message_id: int = Field(description="근거가 된 사용자 메시지 ID")
    message_at: datetime = Field(description="메시지 발화 시각(시간대 포함). 상대 날짜 해석 기준")
    candidates: list[MemoryCandidate] = Field(default_factory=list)

    @field_validator("message_at")
    @classmethod
    def _tz(cls, value: datetime) -> datetime:
        return _require_timezone(value)


# ---------------------------------------------------------------------------
# 기억 Context: 답변 생성 입력
# ---------------------------------------------------------------------------


class ContextRequest(BaseModel):
    """페르소나 모듈이 기억을 요청할 때 보내는 값."""

    model_config = ConfigDict(extra="forbid")

    user_id: int
    character_id: int
    query: str | None = Field(
        default=None,
        max_length=2000,
        description="현재 사용자 메시지. 관련 기억 선별에 사용. None이면 선제발화용 조회(예정 일정만)",
    )
    max_items: int = Field(default=10, ge=1, le=50, description="facts 최대 개수 (상한이지 목표가 아니다)")
    max_chars: int = Field(
        default=1500,
        ge=100,
        le=8000,
        description="facts의 content 글자 수 합계 상한. event_date 등 다른 필드는 세지 않는다",
    )


class MemoryFact(BaseModel):
    """Context에 담기는 기억 하나. 현재 유효한(current·비삭제) 버전만 온다.

    취소·완료된 일정도 최신 기록이므로 온다. event_state로 구분한다.
    """

    model_config = ConfigDict(extra="forbid")

    event_id: int
    version_id: int = Field(description="선제발화 예약 등에서 최신성 재확인에 쓰는 ID")
    version: int
    kind: MemoryKind
    content: str
    event_date: date | None = Field(default=None, description="일정의 날짜. schedule이면 항상 있다")
    event_time: time | None = Field(
        default=None, description="일정의 시각. None이면 사용자가 시각을 말하지 않은 것. 날짜만 말한다"
    )
    event_state: EventState | None = Field(
        default=None,
        description="scheduled: 예정 / cancelled: 취소됨(예정으로 말하지 않는다) / done: 끝남. schedule이 아니면 None",
    )
    source_message_id: int = Field(description="근거 메시지. 답변에서 출처 확인 가능")
    pending_review: bool = Field(
        default=False,
        description="이 사건에 아직 반영하지 못한 정정·취소·삭제 후보가 있음. 내용이 바뀌었을 수 있으니 단정하지 않는다",
    )

    @model_validator(mode="after")
    def _check_rules(self) -> "MemoryFact":
        _check_event_date_time(self.kind, self.event_date, self.event_time)
        if self.kind == "schedule":
            if self.event_date is None:
                raise ValueError("schedule 기억에는 event_date가 있어야 합니다.")
            if self.event_state is None:
                raise ValueError("schedule 기억에는 event_state가 있어야 합니다.")
        elif self.event_state is not None:
            raise ValueError(f"{self.kind} 기억에는 event_state를 넣지 않습니다.")
        return self

    @field_serializer("event_time", when_used="json")
    def _serialize_time(self, value: time | None) -> str | None:
        return _hhmm(value)


class MemoryContext(BaseModel):
    """기억 모듈의 응답. status로 '기억 없음'과 '검색 실패'를 구분한다."""

    model_config = ConfigDict(extra="forbid")

    status: ContextStatus = Field(
        description=(
            "ok: 관련 기억 있음 / empty: 이번 조회에서 돌려줄 기억 없음(정상. '말한 적 없다'는 뜻이 아님) / "
            "unavailable: 검색 실패(DB 오류 등). 있는지 없는지 모름"
        )
    )
    user_id: int
    character_id: int
    facts: list[MemoryFact] = Field(default_factory=list)
    truncated: bool = Field(
        default=False, description="예산 때문에 관련 기억이 통째로 빠진 것이 하나라도 있는지. 문장을 자른 것이 아니다"
    )
    message: str | None = Field(default=None, description="unavailable일 때 원인 설명")

    @model_validator(mode="after")
    def _check_rules(self) -> "MemoryContext":
        if self.status == "ok" and not self.facts:
            raise ValueError("status가 ok면 facts가 비어 있으면 안 됩니다. 비어 있으면 empty를 쓰세요.")
        if self.status == "empty" and self.facts:
            raise ValueError("status가 empty면 facts가 비어 있어야 합니다.")
        if self.status == "unavailable" and not self.message:
            raise ValueError("status가 unavailable이면 message에 원인을 적어야 합니다.")
        return self


# ---------------------------------------------------------------------------
# 기억 저장·조회: /memory/events API (S15P31C109-77)
# ---------------------------------------------------------------------------


class MemoryEventCreate(BaseModel):
    """새 사건 1개와 첫 버전(v1, current)을 저장하는 요청.

    같은 사건인지 판단하지 않는다. 같은 요청을 두 번 보내면 사건이 2개 생긴다.
    기존 사건 확인은 추출 단계(S15P31C109-79), 정정·취소·완료는 S15P31C109-78, 삭제는 -147에서 한다.
    """

    # str_strip_whitespace: 앞뒤 공백을 지운 뒤 길이를 검사한다. "   "는 빈 값으로 거부된다.
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    user_id: int = Field(gt=0)
    character_id: int = Field(gt=0)
    kind: MemoryKind
    event_key: str = Field(min_length=1, max_length=100, description="후보 검색용 힌트. 사건 확정 근거가 아니다")
    content: str = Field(min_length=1, max_length=500, description="자연어 사실")
    event_date: date | None = Field(
        default=None, description="schedule이면 필수, 그 외에는 넣지 않는다. 서비스 시간대 벽시계 날짜"
    )
    event_time: time | None = Field(default=None, description="사용자가 시각을 말했을 때만. 날짜만 알면 비운다")
    evidence: list[EvidenceItem] | None = Field(default=None, description="근거 발화 (역할: 인용)")
    source_message_id: int = Field(gt=0, description="근거가 된 사용자 메시지 ID")

    @model_validator(mode="after")
    def _check_rules(self) -> "MemoryEventCreate":
        _check_event_date_time(self.kind, self.event_date, self.event_time)
        if self.kind == "schedule" and self.event_date is None:
            raise ValueError("schedule 기억에는 event_date가 필요합니다.")
        return self


class MemoryEventList(BaseModel):
    """사용자·캐릭터별 활성 기억 목록. 삭제된 사건과 superseded 버전은 빠진다.

    취소·완료된 일정은 current 버전으로 남아 있으므로 포함된다(event_state로 구분).
    """

    model_config = ConfigDict(extra="forbid")

    user_id: int
    character_id: int
    facts: list[MemoryFact] = Field(default_factory=list)


class MemoryVersionItem(BaseModel):
    """사건 이력의 버전 하나."""

    model_config = ConfigDict(extra="forbid")

    version_id: int
    version: int
    content: str
    event_date: date | None = None
    event_time: time | None = None
    version_status: VersionStatus
    event_state: EventState | None = None
    evidence: list[EvidenceItem] | None = None
    source_message_id: int
    created_at: datetime

    @field_serializer("event_time", when_used="json")
    def _serialize_time(self, value: time | None) -> str | None:
        return _hhmm(value)


class MemoryEventHistory(BaseModel):
    """사건 하나의 전체 버전 이력 (version 오름차순). 삭제된 사건은 조회되지 않는다."""

    model_config = ConfigDict(extra="forbid")

    event_id: int
    user_id: int
    character_id: int
    kind: MemoryKind
    event_key: str
    pending_review: bool = False
    versions: list[MemoryVersionItem]
