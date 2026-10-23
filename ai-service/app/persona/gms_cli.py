"""GMS CLI: our character settings, visible diagnostics, opening and idle conversation."""
import argparse
import asyncio
import json
from contextlib import suppress
from time import perf_counter
from app.persona.cli_provider import get_reply_generator, ModelNotConfiguredError
from app.persona.cli_schemas import ChatRequest
from app.persona.prompt_builder import load_system_prompt
from app.persona.character_settings import get_character_settings_provider
from app.persona.history_limits import MAX_HISTORY_MESSAGES
from app.persona.gms import GmsReplyGenerator
from app.persona.cli_errors import describe_error
from app.persona.cli_diagnostics import describe_diagnostic
from app.persona.cli_input import read_line
from app.persona.generation_audit import PROMPT_TEMPLATE_VERSION

EVENT_RULES = {
    "opening": "사용자가 CLI에 접속했고 아직 아무 말도 하지 않았다. 캐릭터가 먼저 짧게 인사하고 일상 화제 하나를 자연스럽게 꺼낸다. 사용자 이름·현재 상황은 추측하지 않는다.",
    "topic": "사용자가 캐릭터가 먼저 화제를 꺼내기를 요청했다. 직전 이야기와 자연스럽게 이어지거나 새로운 일상 화제 하나를 짧게 제안한다. 대표 취향만 반복하지 않는다.",
    "idle": "사용자 입력이 잠시 없는 동안 캐릭터가 한 번 먼저 말을 건다. 답장을 재촉하거나 기다렸다고 부담을 주지 말고, 가벼운 자기 생각이나 새로운 일상 화제 하나만 짧게 꺼낸다.",
}

def cli_messages(character, history, *, text=None, event=None, prompt_mode="current"):
    # Validate the actual user message; initiative events are not fake user turns.
    body = ChatRequest(character_id=character, message=text if text is not None else "CLI event", history=[])
    if prompt_mode == "current":
        system = load_system_prompt(body.character_id, get_character_settings_provider())
    elif prompt_mode == "profile-only":
        # CLI comparison only: same character data, no added dialogue/style/group rules.
        if event is not None:
            raise ValueError("profile-only comparison accepts user turns only")
        system = get_character_settings_provider().get(character).profile
    else:
        raise ValueError("unknown prompt comparison mode")
    messages = [{"role": "system", "content": system}, *[dict(m) for m in history[-MAX_HISTORY_MESSAGES:]]]
    if event is not None:
        messages.append({"role": "developer", "content": EVENT_RULES[event] + "\n" + '직전 사용자 화제와 직접 연결되는 생각으로 이어간다. 연관 없는 대표색·꾸미기·대표 음식·아이돌 연습을 끼워 넣지 않는다. 직전 답변을 그대로 복사하거나 질문만 되풀이하지 않는다. 나레이션·행동지문 없이 캐릭터가 보내는 채팅 말만 쓴다. 자기 이야기를 일방적으로 선언하지 말고 부드럽게 건네며, 매번 허락을 묻지는 않는다.'})
    if text is not None:
        messages.append({"role": "user", "content": text})
    return messages

def remember_initiative(history, text):
    # Keep consecutive assistant utterances together; do not fabricate a user.
    if history and history[-1]["role"] == "assistant":
        history[-1] = {"role": "assistant", "content": history[-1]["content"] + "\n" + text}
    else:
        history.append({"role": "assistant", "content": text})
    del history[:-MAX_HISTORY_MESSAGES]

async def delayed_notice(has_text, *, started, threshold=5):
    """Temporary CLI progress notice, not a failed request or API error."""
    await asyncio.sleep(threshold)
    if not has_text():
        print(json.dumps({
            "scope": "CLI_DEBUG_ONLY", "code": "CLI_RESPONSE_DELAYED",
            "message": "\uC544\uC9C1 \uCCAB \uC751\uB2F5\uC744 \uAE30\uB2E4\uB9AC\uACE0 \uC788\uC2B5\uB2C8\uB2E4. \uC694\uCCAD\uC740 \uACC4\uC18D \uC9C4\uD589 \uC911\uC785\uB2C8\uB2E4.",
            "elapsedMs": round((perf_counter()-started)*1000),
            "diagnosis": "\uB124\uD2B8\uC6CC\uD06C\u00B7\uACF5\uAE09\uC790 \uB300\uAE30\u00B7\uBAA8\uB378 \uC0DD\uC131 \uC911 \uC5B4\uB290 \uAD6C\uAC04\uC778\uC9C0\uB294 \uD655\uC815\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4."
        }, ensure_ascii=False), flush=True)

async def run(character: str, *, stream: bool = True, opening: bool = True, idle_seconds: float = 60, diagnostics: bool = True, prompt_mode: str = "current", show_metrics: bool = True):
    if prompt_mode not in ("current", "profile-only"):
        raise ValueError("unknown prompt comparison mode")
    if prompt_mode == "profile-only":
        opening = False
        idle_seconds = 0
    setup_started = perf_counter()
    secrets = []
    def show_error(error, *, stage, started, first_text_ms=None):
        if diagnostics:
            print(describe_diagnostic(error, stage=stage,
                elapsed_ms=(perf_counter()-started)*1000, secrets=secrets,
                first_text_ms=first_text_ms))
        else:
            print(describe_error(error, stage=stage))
    try:
        generator = get_reply_generator()
        if not isinstance(generator, GmsReplyGenerator):
            raise ModelNotConfiguredError
        generator.capture_diagnostics = diagnostics
        for name in type(generator.settings).model_fields:
            value = getattr(generator.settings, name)
            if hasattr(value, "get_secret_value"):
                secrets.append(value.get_secret_value())
    except Exception as error:
        show_error(error, stage="settings", started=setup_started)
        return 1
    history = []
    automatic = True

    async def turn(*, text=None, event=None):
        started = perf_counter()
        preview_started = False
        first_text_at = None
        stage = "input"
        try:
            messages = cli_messages(character, history, text=text, event=event, prompt_mode=prompt_mode)
            prepared = perf_counter()
            stage = "gms"
            def display(delta):
                nonlocal first_text_at, preview_started
                if not delta:
                    return
                if first_text_at is None:
                    first_text_at = perf_counter()
                if not preview_started:
                    print(f"{character}: ", end="", flush=True)
                    preview_started = True
                print(delta, end="", flush=True)
            notice = asyncio.create_task(delayed_notice(
                lambda: first_text_at is not None, started=prepared)) if diagnostics else None
            try:
                if stream and generator.settings.gms_protocol == "responses":
                    result = await generator.stream_result(messages, display)
                    print()
                else:
                    result = await generator.generate_result(messages)
            finally:
                if notice is not None:
                    notice.cancel()
                    with suppress(asyncio.CancelledError):
                        await notice
            completed = perf_counter()
        except Exception as error:
            if preview_started:
                print()
            show_error(error, stage=stage, started=started,
                first_text_ms=round((first_text_at-prepared)*1000) if first_text_at is not None else None)
            print("[이력] 실패한 요청과 미완료 답변은 대화 이력에 추가하지 않았습니다.")
            return False
        if not preview_started:
            print(f"{character}: {result.text}")
        if show_metrics:
            print(f"[event={event or 'user'}, model={result.model or 'unknown'}, input={result.prompt_tokens}, output={result.completion_tokens}, prepare_ms={(prepared-started)*1000:.1f}, gms_ms={(completed-prepared)*1000:.0f}, first_text_ms={round((first_text_at-prepared)*1000) if first_text_at is not None else 'buffered'}]")
        if event is not None:
            remember_initiative(history, result.text)
        else:
            history.extend([{"role": "user", "content": text}, {"role": "assistant", "content": result.text}])
            del history[:-MAX_HISTORY_MESSAGES]
        return True

    async def idle():
        if automatic:
            await turn(event="idle")

    async with generator.connection():
        print(f"[prompt_mode={prompt_mode}, character={character}, model={generator.settings.gms_model}, prompt_version={PROMPT_TEMPLATE_VERSION}]")
        print("GMS 페르소나 대화: 우리가 작성한 설정 사용. 로컬 가드레일·장기기억·앱 푸시 미연결.")
        print("/topic: 먼저 화제 꺼내기, /pause·/resume: 자동 선제발화 끄기·켜기, /reset: 초기화, /quit: 종료")
        if opening:
            await turn(event="opening")
        while True:
            try:
                text = (await read_line(idle, idle_seconds=idle_seconds if automatic else 0)).strip()
            except (EOFError, KeyboardInterrupt):
                break
            if text == "/quit":
                break
            if text == "/pause":
                automatic = False
                print("자동 선제발화를 껐습니다.")
                continue
            if text == "/resume":
                automatic = True
                print("자동 선제발화를 켰습니다.")
                continue
            if text == "/reset":
                history.clear()
                if opening:
                    await turn(event="opening")
                continue
            if text == "/topic":
                if prompt_mode == "profile-only":
                    print("profile-only: enter a user message; initiative instructions are excluded.")
                    continue
                await turn(event="topic")
                continue
            if text:
                await turn(text=text)
    return 0

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--character", choices=["ayaa", "komi", "niah"], required=True)
    parser.add_argument("--no-stream", action="store_true")
    parser.add_argument("--no-opening", action="store_true")
    parser.add_argument("--idle-seconds", type=float, default=60,
                        help="Idle initiative interval in seconds; 0 disables it. Native Windows console only.")
    parser.add_argument("--no-diagnostics", action="store_true",
                        help="Disable temporary CLI codes, response bodies and tracebacks.")
    parser.add_argument("--prompt-mode", choices=["current", "profile-only"], default="current",
                        help="CLI comparison: current rules or character profile alone. Not a historical version.")
    parser.add_argument("--hide-metrics", action="store_true",
                        help="Hide timing/token lines for conversation screenshots.")
    args = parser.parse_args()
    if args.idle_seconds < 0:
        parser.error("--idle-seconds must be 0 or greater")
    raise SystemExit(asyncio.run(run(args.character, stream=not args.no_stream,
        opening=not args.no_opening, idle_seconds=args.idle_seconds,
        diagnostics=not args.no_diagnostics, prompt_mode=args.prompt_mode,
        show_metrics=not args.hide_metrics)))

if __name__ == "__main__":
    main()
