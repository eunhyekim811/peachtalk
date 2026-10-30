"""환경변수(.env) 기반 설정.

실제 값은 .env 파일에 두고 git에 올리지 않는다. 필요한 항목은 .env.example 참고.
"""

from functools import lru_cache
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # 실행 환경: local / dev / prod
    app_env: str = "local"

    # DB 연결 문자열. 없으면 서버는 뜨되 DB 기능만 503을 낸다.
    # 예: postgresql+psycopg://peachtalk:peachtalk@127.0.0.1:5432/peachtalk
    database_url: str | None = None

    # 외부 LLM(GMS) 호출 정보. 모델 호출 공통 모듈에서 사용한다.
    # SecretStr은 로그나 오류 메시지에 값이 찍히지 않게 가려 준다.
    gms_api_key: SecretStr | None = None
    gms_base_url: str | None = None

    # 기억 문장 임베딩(S15P31C109-82). GMS의 OpenAI 호환 /embeddings를 쓰고 키는 gms_api_key를 같이 쓴다.
    # 모델을 바꾸면 저장된 벡터와 비교할 수 없어 전부 다시 만들어야 한다. 답변 생성 모델(GMS_MODEL)과는 독립이다.
    embedding_model: str = "text-embedding-3-small"
    # 전체 주소. 비우면 gms_base_url 뒤에 /embeddings를 붙인다.
    embedding_url: str | None = None
    embedding_timeout_seconds: float = 15.0
    # 의미 검색 하한(코사인 거리). 이보다 먼 기억은 "무관"으로 보고 후보에서 뺀다. 조회 깔때기(-80)가 쓴다.
    # 2026-10-30 개발용 측정(eval/results/embedding-distance-2026-10-30.md)에서 관련 63%·무관 2.3%가 남는 지점. 제안값이며 운영 데이터로 다시 잰다.
    memory_search_max_distance: float = 0.70

    # API 응답의 시각을 표시할 시간대 (IANA 이름). DB에는 시간대와 함께 저장되고,
    # 응답 직전에 이 시간대로 바꿔 내보낸다. 같은 순간이라도 "05:00Z"를 LLM이
    # 새벽 5시로 읽는 실수를 막기 위해서다.
    app_timezone: str = "Asia/Seoul"

    @field_validator("app_timezone")
    @classmethod
    def _known_timezone(cls, value: str) -> str:
        # 오타가 있으면 첫 요청이 아니라 서버 시작 시점에 바로 실패하게 한다.
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError(f"알 수 없는 시간대입니다: {value!r}. 예: Asia/Seoul") from exc
        return value

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.app_timezone)


@lru_cache
def get_settings() -> Settings:
    """설정을 한 번만 읽어 재사용한다."""
    return Settings()
