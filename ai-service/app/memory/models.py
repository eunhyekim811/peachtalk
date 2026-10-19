"""장기기억 테이블.

- memory_events: 사건 1개 = 행 1개. 누구(user)·어느 캐릭터·어떤 종류·어떤 사건인지.
- memory_versions: 사건의 변화 1번 = 행 1개. 내용·시각·상태·근거 메시지.

규칙 (자세한 내용은 docs/memory-schema.md)
- 기억이 바뀌면 새 버전을 추가하고 이전 활성 버전은 superseded로 바꾼다. 행을 지우지 않는다.
- 한 사건에 active 버전은 최대 하나다. 취소되면 0개. (부분 유니크 인덱스로 DB가 보장)
- 사건의 확정 식별자는 memory_events.id다. event_key는 후보를 찾는 힌트일 뿐 유일하지 않다.
- 같은 사건·같은 근거 메시지의 버전은 하나뿐이다. 재처리는 아무 변경 없이 끝난다.
- last_source_message_id: 이 사건에 마지막으로 반영한 메시지. 취소·삭제 뒤에도 남아
  더 오래된 메시지의 늦은 반영을 거부하는 기준이 된다.
- 사용자가 잊어 달라고 하면 memory_events.is_deleted = true. 행은 차단 기록으로 남긴다.
- user_id·character_id·source_message_id는 public 스키마(Spring)의 ID를 가리키지만
  외래키는 걸지 않는다. 테이블 소유가 다르고 아직 생성 전이기 때문이다.
"""

from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.models import AI_SCHEMA, Base

MEMORY_KINDS = ("schedule", "preference", "fact")
VERSION_STATUSES = ("active", "superseded", "cancelled")


class MemoryEvent(Base):
    __tablename__ = "memory_events"
    __table_args__ = (
        CheckConstraint(f"kind IN {MEMORY_KINDS}", name="ck_memory_events_kind"),
        # event_key는 유일하지 않다. 같은 키의 사건이 여럿일 수 있고(1차·2차 면접),
        # 같은 사건인지의 판단은 코드가 id 기준으로 한다. 후보 검색용 인덱스만 둔다.
        Index("ix_memory_events_key", "user_id", "character_id", "event_key"),
        Index("ix_memory_events_owner", "user_id", "character_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    character_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    kind: Mapped[str] = mapped_column(Text, nullable=False)
    event_key: Mapped[str] = mapped_column(Text, nullable=False)
    is_deleted: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    # 이 사건에 마지막으로 반영한 사용자 메시지. 정정·취소·삭제 모두 갱신한다.
    last_source_message_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    versions: Mapped[list["MemoryVersion"]] = relationship(
        back_populates="event", order_by="MemoryVersion.version"
    )


class MemoryVersion(Base):
    __tablename__ = "memory_versions"
    __table_args__ = (
        CheckConstraint(f"status IN {VERSION_STATUSES}", name="ck_memory_versions_status"),
        UniqueConstraint("event_id", "version", name="uq_memory_versions_event_version"),
        # 같은 사건·같은 근거 메시지의 버전은 하나뿐이다. 같은 메시지 재처리를 막는다.
        UniqueConstraint("event_id", "source_message_id", name="uq_memory_versions_event_source"),
        # 한 사건에 active 버전은 최대 하나다.
        Index(
            "ux_memory_versions_active",
            "event_id",
            unique=True,
            postgresql_where="status = 'active'",
        ),
        Index("ix_memory_versions_event_at", "event_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    event_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey(f"{AI_SCHEMA}.memory_events.id", ondelete="CASCADE"), nullable=False
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    # 일정(schedule)일 때만 값이 있다. 시간대 포함.
    event_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(Text, nullable=False)
    # 이 버전의 근거가 된 사용자 메시지 (public.messages.id, BIGINT 가정)
    source_message_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    event: Mapped[MemoryEvent] = relationship(back_populates="versions")
