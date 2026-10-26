"""python -m app.guardrail.cli: GMS로 문장을 하나씩 검사하는 터미널 실험 도구."""

from typing import Annotated

from pydantic import Field, RootModel

from app.core.errors import AppError
from app.guardrail.model_client import GmsModelClient, get_model_client
from app.guardrail.prompts import TERM_DETECTION_PROMPT


class DetectionResult(RootModel[Annotated[float, Field(ge=0, le=1, strict=True, allow_inf_nan=False)]]):
    """응답 스키마를 전송하지 않고 반환된 숫자의 타입·범위를 로컬에서 검증한다."""


def detection_payload(text: str) -> dict[str, object]:
    return {"text": text}


def print_usage(usage: dict[str, int]) -> None:
    if not usage:
        print("usage: GMS가 사용량을 반환하지 않아 확인할 수 없습니다.")
        return
    print("usage: " + " ".join(
        f"{label}={usage.get(field, '?')}" for label, field in (
            ("input", "prompt_tokens"), ("output", "completion_tokens"),
            ("total", "total_tokens"), ("reasoning", "reasoning_tokens"),
            ("cached", "cached_tokens"),
        )
    ))


def run(client: GmsModelClient) -> int:
    print("욕설·모욕·성적 표현 탐지: 0~1 숫자 (0.5 부근은 불확실)")
    print("GMS 추정값이며 확률 보정·정확도는 검증되지 않았습니다. 추론 none, 출력 한도 32토큰.")
    print("문장마다 실제 GMS를 호출합니다. 종료: /exit, /quit 또는 Ctrl+C")
    try:
        while True:
            text = input("입력> ").strip()
            if text.lower() in {"/exit", "/quit"}:
                return 0
            if not text:
                continue
            usage: dict[str, int] = {}
            try:
                result = client.inspect_as(
                    TERM_DETECTION_PROMPT, detection_payload(text), DetectionResult,
                    plain_text=True, reasoning_effort="none", max_completion_tokens=32,
                    on_usage=usage.update,
                )
            except AppError as exc:
                print(f"ERROR [{exc.code}]: {exc.message}")
                if exc.code == "GUARDRAIL_NOT_CONFIGURED":
                    return 1
                if usage:
                    print_usage(usage)
                continue
            print(result.model_dump_json())
            print_usage(usage)
    except (EOFError, KeyboardInterrupt):
        print("\n종료합니다.")
        return 0


def main() -> int:
    try:
        client = get_model_client()
    except AppError as exc:
        print(f"ERROR [{exc.code}]: {exc.message}")
        return 1
    return run(client)


if __name__ == "__main__":
    raise SystemExit(main())
