"""python -m app.guardrail.cli: 문장 → Yes/No → 고정 공지 또는 통과."""

from app.core.errors import AppError
from app.guardrail.model_client import GmsModelClient, get_model_client
from app.guardrail.prompts import TERM_DETECTION_PROMPT
from app.guardrail.service import result_from_verdict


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
    print("문장 검사: Yes=제한 대상 감지, No=미감지")
    print("Yes이면 준비된 공지, No이면 통과. /exit 또는 /quit으로 종료")
    try:
        while True:
            text = input("입력> ").strip()
            if text.lower() in {"/exit", "/quit"}:
                return 0
            if not text:
                continue
            usage: dict[str, int] = {}
            try:
                verdict = client.inspect(TERM_DETECTION_PROMPT, text, on_usage=usage.update)
            except AppError as exc:
                print(f"ERROR [{exc.code}]: {exc.message}")
                if exc.code == "GUARDRAIL_NOT_CONFIGURED":
                    return 1
                if usage:
                    print_usage(usage)
                continue
            print(verdict.root)
            print(result_from_verdict(verdict).model_dump_json(exclude_none=True))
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
