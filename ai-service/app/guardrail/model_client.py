"""GMS의 OpenAI 호환 Chat Completions 연결부. 실제 GMS 호환 여부는 별도 확인한다.

공통 설정·의존성 변경 없이 기존 GMS 키/기본 주소를 재사용한다.
모델명·Chat Completions URL·타임아웃은 가드레일 전용 설정으로 받는다.
"""

import json
from http.client import HTTPException
from time import perf_counter
from typing import Callable, Protocol
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from pydantic import Field, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.guardrail.schemas import ModelVerdict
from app.guardrail.timing import TimingCallback, TimingHTTPSHandler, TimingValues

_MAX_RESPONSE_BYTES = 65536


def _usage_metrics(raw: object) -> dict[str, int]:
    """모델이 제공한 토큰 수만 추린다. 누락된 값이나 GMS 잔여량을 추정하지 않는다."""
    if not isinstance(raw, dict):
        return {}
    metrics = {}
    for field in ("prompt_tokens", "completion_tokens", "total_tokens"):
        value = raw.get(field)
        if type(value) is int and value >= 0:
            metrics[field] = value
    for details, field in (
        ("completion_tokens_details", "reasoning_tokens"),
        ("prompt_tokens_details", "cached_tokens"),
    ):
        nested = raw.get(details)
        value = nested.get(field) if isinstance(nested, dict) else None
        if type(value) is int and value >= 0:
            metrics[field] = value
    return metrics


class GuardrailSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="GUARDRAIL_", env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    model: str = Field(default="", repr=False)
    chat_completions_url: str = Field(default="", repr=False)
    timeout_sec: float = Field(default=15, gt=0, le=120, allow_inf_nan=False)


class ModelClient(Protocol):
    def inspect(self, system_prompt: str, text: str, *, on_timing: TimingCallback | None = None) -> ModelVerdict: ...


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # 다른 주소로 인증 헤더가 전달되지 않도록 리다이렉트를 따르지 않는다.
        return None


def invalid_result() -> AppError:
    return AppError("GUARDRAIL_INVALID_RESULT", "검사 모델의 결과 형식이 올바르지 않습니다.", 502)


class GmsModelClient:
    def __init__(self, common: Settings, settings: GuardrailSettings) -> None:
        self._common = common
        self._settings = settings

    def _request_url(self) -> str:
        settings = self._settings
        key = self._common.gms_api_key
        url = settings.chat_completions_url.strip()
        if not url and self._common.gms_base_url:
            # GMS_BASE_URL은 /chat/completions 직전까지의 API 기본 주소를 뜻한다.
            url = self._common.gms_base_url.rstrip("/") + "/chat/completions"
        try:
            parsed_url = urlsplit(url)
            valid_url = (
                parsed_url.scheme == "https" and parsed_url.hostname
                and not parsed_url.username and not parsed_url.password
                and not parsed_url.query and not parsed_url.fragment
            )
        except ValueError:
            valid_url = False
        if not key or not key.get_secret_value().strip() or not settings.model.strip() or not valid_url:
            raise AppError(
                "GUARDRAIL_NOT_CONFIGURED", "검사 모델의 키·HTTPS 주소·모델명을 설정해야 합니다.", 503
            )
        return url

    def validate_configuration(self) -> None:
        """모델 호출 없이 설정을 검사한다. CLI의 답변 생성 전에 사용한다."""
        self._request_url()

    def inspect(
        self, system_prompt: str, text: str, *,
        on_usage: Callable[[dict[str, int]], None] | None = None,
        on_timing: TimingCallback | None = None,
    ) -> ModelVerdict:
        """API와 CLI 모두 차단 여부·사유 JSON을 요청하고 같은 계약으로 검증한다."""
        url = self._request_url()
        settings = self._settings
        key = self._common.gms_api_key

        body = {
            "model": settings.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": text},
            ],
            "response_format": {"type": "text"},
            "reasoning_effort": "none",
            "max_completion_tokens": 256,
            "stream": False,
        }
        request = Request(
            url,
            data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {key.get_secret_value()}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        timings: TimingValues = {"connect_s": None, "response_wait_s": None, "body_read_s": None}
        started = perf_counter()
        try:
            handlers = [_NoRedirect()]
            if on_timing is not None:
                handlers.append(TimingHTTPSHandler(timings))
            with build_opener(*handlers).open(request, timeout=settings.timeout_sec) as response:
                read_started = perf_counter()
                try:
                    data = response.read(_MAX_RESPONSE_BYTES + 1)
                finally:
                    timings["body_read_s"] = perf_counter() - read_started
        except HTTPError as exc:
            exc.close()
            raise AppError(
                "GUARDRAIL_UPSTREAM_ERROR",
                f"검사 모델 호출에 실패했습니다. (HTTP {exc.code})",
                502,
            ) from None
        except TimeoutError:
            raise AppError("GUARDRAIL_TIMEOUT", "검사 모델 응답 시간이 초과되었습니다.", 504) from None
        except URLError as exc:
            if isinstance(exc.reason, TimeoutError):
                raise AppError("GUARDRAIL_TIMEOUT", "검사 모델 응답 시간이 초과되었습니다.", 504) from None
            raise AppError("GUARDRAIL_UPSTREAM_ERROR", "검사 모델에 연결할 수 없습니다.", 502) from None
        except (OSError, HTTPException, ValueError):
            raise AppError("GUARDRAIL_UPSTREAM_ERROR", "검사 모델 호출에 실패했습니다.", 502) from None
        finally:
            if on_timing is not None:
                timings["request_total_s"] = perf_counter() - started
                on_timing(timings)

        if len(data) > _MAX_RESPONSE_BYTES:
            raise invalid_result()
        try:
            envelope = json.loads(data)
            if not isinstance(envelope, dict):
                raise ValueError("invalid envelope")
            if on_usage is not None:
                on_usage(_usage_metrics(envelope.get("usage")))
            choices = envelope["choices"]
            if not isinstance(choices, list) or len(choices) != 1:
                raise ValueError("unexpected choice count")
            choice = choices[0]
            message = choice["message"]
            if not isinstance(message, dict):
                raise ValueError("invalid message")
            if choice["finish_reason"] != "stop" or message.get("refusal") or message.get("tool_calls"):
                raise ValueError("incomplete or refused")
            content = message["content"]
            if not isinstance(content, str):
                raise ValueError("missing verdict text")
            return ModelVerdict.model_validate_json(content)
        except (ValueError, TypeError, KeyError, IndexError):
            raise invalid_result() from None


def get_model_client() -> GmsModelClient:
    try:
        return GmsModelClient(get_settings(), GuardrailSettings())
    except ValidationError:
        raise AppError("GUARDRAIL_NOT_CONFIGURED", "검사 모델 설정을 확인해야 합니다.", 503) from None
