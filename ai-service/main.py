from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.config import get_settings
from app.core.db import check_connection
from app.core.errors import register_error_handlers
from app.guardrail.router import router as guardrail_router
from app.guardrail.model_client import close_model_client
from app.memory.router import router as memory_router
from app.persona.router import router as persona_router

settings = get_settings()

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        yield
    finally:
        close_model_client()


app = FastAPI(title="PeachTalk AI Service", lifespan=lifespan)
register_error_handlers(app)

# 모듈별 라우터 연결. 새 모듈은 여기에 한 줄 추가한다.
app.include_router(memory_router, prefix="/memory", tags=["memory"])
app.include_router(persona_router, prefix="/persona", tags=["persona"])
app.include_router(guardrail_router, prefix="/guardrail", tags=["guardrail"])


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "env": settings.app_env}


@app.get("/health/db")
def health_db() -> dict[str, object]:
    """DB 연결·pgvector·ai 스키마 상태. DB가 없으면 503."""
    return check_connection()
