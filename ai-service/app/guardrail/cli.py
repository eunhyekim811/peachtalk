"""python -m app.guardrail.cli: GMS로 문장을 하나씩 검사하는 터미널 실험 도구."""

from pydantic import BaseModel, ConfigDict, Field

from app.core.errors import AppError
from app.guardrail.model_client import GmsModelClient, get_model_client
from app.guardrail.prompts import TERM_DETECTION_PROMPT


class DetectionResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    detected: bool = Field(strict=True)


def run(client: GmsModelClient) -> int:
    print("욕설·모욕·성적 표현 탐지: Yes=탐지, No=미탐지")
    print("문장마다 실제 GMS를 호출합니다. 종료: /exit, /quit 또는 Ctrl+C")
    try:
        while True:
            text = input("입력> ").strip()
            if text.lower() in {"/exit", "/quit"}:
                return 0
            if not text:
                continue
            try:
                result = client.inspect_as(
                    TERM_DETECTION_PROMPT, {"text": text}, DetectionResult
                )
            except AppError as exc:
                print(f"ERROR [{exc.code}]: {exc.message}")
                if exc.code == "GUARDRAIL_NOT_CONFIGURED":
                    return 1
                continue
            print("Yes" if result.detected else "No")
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
