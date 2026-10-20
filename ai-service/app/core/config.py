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
