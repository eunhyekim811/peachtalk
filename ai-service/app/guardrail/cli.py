"""python -m app.guardrail.cli: 문장 → 차단 여부·사유 → 고정 공지 또는 통과."""

import argparse

from app.core.errors import AppError
from app.guardrail.error_notices import print_error_notice
from app.guardrail.model_client import GmsModelClient, get_model_client
from app.guardrail.prompts import TERM_DETECTION_PROMPT
from app.guardrail.service import result_from_verdict
from app.guardrail.term_candidates import build_inspection_payload
from app.guardrail.timing import print_inspection_timing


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


def run(client: GmsModelClient, *, show_usage: bool = False, show_timing: bool = False) -> int:
    print("문장 검사: Yes=제한 대상 감지, No=미감지")
    print("Yes이면 준비된 공지와 차단 사유, No이면 통과. /exit 또는 /quit으로 종료")
    try:
        while True:
            text = input("입력> ").strip()
            if text.lower() in {"/exit", "/quit"}:
                return 0
            if not text:
                continue
            usage: dict[str, int] = {}
            try:
                options = {"on_timing": print_inspection_timing} if show_timing else {}
                verdict = client.inspect(
                    TERM_DETECTION_PROMPT, build_inspection_payload(text), on_usage=usage.update, **options,
                )
                result = result_from_verdict(verdict)
            except AppError as exc:
                print_error_notice(exc)
                if exc.code == "GUARDRAIL_NOT_CONFIGURED":
                    return 1
                if show_usage and usage:
                    print_usage(usage)
                continue
            print("Yes" if result.blocked else "No")
            if result.blocked:
                print(result.message)
                print(f"[차단 사유] {result.reason}")
            if show_usage:
                print_usage(usage)
    except (EOFError, KeyboardInterrupt):
        print("\n종료합니다.")
        return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--show-usage", action="store_true", help="판정별 GMS 토큰 사용량 표시")
    parser.add_argument("--show-timing", action="store_true", help="연결 준비·응답 대기·수신 시간을 초 단위로 표시")
    args = parser.parse_args()
    try:
        client = get_model_client()
    except AppError as exc:
        print_error_notice(exc)
        return 1
    return run(client, show_usage=args.show_usage, show_timing=args.show_timing)


if __name__ == "__main__":
    raise SystemExit(main())
