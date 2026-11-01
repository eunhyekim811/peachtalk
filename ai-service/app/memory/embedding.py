"""기억 문장 임베딩 (S15P31C109-82). 담당: 윤성용

문장을 숫자 벡터로 바꿔 "뜻이 가까운가"를 거리로 잴 수 있게 한다. 의미 검색(service.search_similar)의 입력이다.

결정과 근거 (전략 문서 §6.1·§11)
- 모델: GMS의 OpenAI 호환 /embeddings, `text-embedding-3-small`(1,536차원). 2026-10-30 호출 확인.
  비교 대안: 로컬 한국어 임베딩 모델(서버 자원·운영 부담), 대형 임베딩 모델(비용 대비 이득 불명).
  LLM(답변 생성 모델)을 바꿔도 임베딩은 그대로 둔다. 바꾸면 저장된 벡터를 전부 다시 만들어야 하기 때문이다.
- 거리: 코사인 거리(pgvector `<=>`). 이 모델은 단위 길이 벡터를 돌려주므로 L2 거리와 순서가 같다.
- 호출 위치: 잠금 밖. 저장·변경 트랜잭션에 들어가기 전에 벡터를 만들어 둔다(service가 지킨다).
- 실패 처리: 임베딩이 안 되면 기억 자체는 저장하고 벡터만 비운다(embed_or_none). 기억을 잃는 것보다
  의미 검색에서 잠시 빠지는 쪽이 낫다. 비운 벡터를 채우는 백필은 후속.
  검색 쪽(질문 임베딩)은 비울 수 없으므로 503(MEMORY_EMBEDDING_UNAVAILABLE)으로 알린다.

설정(app/core/config.py): EMBEDDING_MODEL, EMBEDDING_URL(비우면 GMS_BASE_URL + /embeddings), EMBEDDING_TIMEOUT_SECONDS.
키는 GMS_API_KEY를 같이 쓴다. 키가 없으면 get_embedder()가 None을 돌려주고 서버는 임베딩 없이 뜬다.
"""

from __future__ import annotations

import logging
from functools import lru_cache
from typing import Protocol

import httpx

from app.core.config import get_settings
from app.core.errors import AppError
from app.memory.models import EMBEDDING_DIMENSIONS

log = logging.getLogger(__name__)

DEFAULT_GMS_BASE_URL = "https://gms.ssafy.io/gmsapi/api.openai.com/v1"


class EmbeddingError(AppError):
    """임베딩을 만들지 못했다. 호출자가 비우고 넘어갈지(저장) 오류로 알릴지(검색) 정한다."""

    def __init__(self, message: str) -> None:
        super().__init__("MEMORY_EMBEDDING_UNAVAILABLE", message, status_code=503)


class Embedder(Protocol):
    """임베딩 제공자가 갖춰야 할 모양. 테스트는 GMS 대신 가짜 구현을 끼운다."""

    model: str

    def embed(self, texts: list[str]) -> list[list[float]]:
        """문장 목록 → 같은 순서의 벡터 목록. 각 벡터는 EMBEDDING_DIMENSIONS 길이."""
        ...


class GmsEmbedder:
    """GMS(OpenAI 호환 /embeddings) 호출. 키는 로그·오류 메시지에 찍지 않는다."""

    def __init__(
        self,
        api_key: str,
        url: str,
        model: str,
        timeout: float = 15.0,
        client: httpx.Client | None = None,
    ) -> None:
        self.model = model
        self._api_key = api_key
        self._url = url
        self._timeout = timeout
        self._client = client or httpx.Client()

    def embed(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        cleaned = [text.strip() for text in texts]
        if any(not text for text in cleaned):
            raise ValueError("빈 문장은 임베딩할 수 없습니다.")

        try:
            response = self._client.post(
                self._url,
                headers={"Authorization": f"Bearer {self._api_key}"},
                json={"model": self.model, "input": cleaned},
                timeout=self._timeout,
            )
        except httpx.HTTPError as exc:
            raise EmbeddingError(f"임베딩 API에 연결하지 못했습니다: {type(exc).__name__}") from exc
        if response.status_code != 200:
            raise EmbeddingError(f"임베딩 API가 {response.status_code}로 답했습니다.")

        try:
            items = response.json()["data"]
            vectors = [item["embedding"] for item in sorted(items, key=lambda item: item["index"])]
        except (ValueError, KeyError, TypeError) as exc:
            raise EmbeddingError("임베딩 API 응답 형식이 예상과 다릅니다.") from exc
        if len(vectors) != len(cleaned) or any(len(vector) != EMBEDDING_DIMENSIONS for vector in vectors):
            raise EmbeddingError(
                f"임베딩 개수·차원이 맞지 않습니다. 기대: {len(cleaned)}개 × {EMBEDDING_DIMENSIONS}차원."
            )
        return [[float(x) for x in vector] for vector in vectors]


def embed_or_none(embedder: Embedder | None, text: str) -> list[float] | None:
    """저장 경로용. 임베딩이 없거나 실패하면 None. 기억은 벡터 없이도 저장한다."""
    if embedder is None:
        return None
    try:
        return embedder.embed([text])[0]
    except EmbeddingError as exc:
        log.warning("임베딩 실패. 기억은 벡터 없이 저장합니다: %s", exc.message)
        return None


@lru_cache
def get_embedder() -> GmsEmbedder | None:
    """설정으로 만든 임베딩 제공자. FastAPI 의존성으로 쓴다. 키가 없으면 None."""
    settings = get_settings()
    if settings.gms_api_key is None or not settings.gms_api_key.get_secret_value():
        log.warning("GMS_API_KEY가 없어 임베딩 없이 동작합니다. 의미 검색 결과는 비어 있게 됩니다.")
        return None
    base_url = (settings.gms_base_url or DEFAULT_GMS_BASE_URL).rstrip("/")
    return GmsEmbedder(
        api_key=settings.gms_api_key.get_secret_value(),
        url=settings.embedding_url or f"{base_url}/embeddings",
        model=settings.embedding_model,
        timeout=settings.embedding_timeout_seconds,
    )
