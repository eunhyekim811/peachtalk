"""환경변수(.env) 기반 설정.

실제 값은 .env 파일에 두고 git에 올리지 않는다. 필요한 항목은 .env.example 참고.
"""

from functools import lru_cache

from pydantic import SecretStr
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


@lru_cache
def get_settings() -> Settings:
    """설정을 한 번만 읽어 재사용한다."""
    return Settings()
