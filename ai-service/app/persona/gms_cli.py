"""GMS CLI persona conversation. No HTTP API, diagnostics or initiative timer."""
import argparse
import asyncio
import json
from contextlib import suppress
from time import perf_counter
from app.persona.gms import GmsReplyGenerator
from app.persona.cli_errors import describe_error
from app.persona.cli_diagnostics import describe_diagnostic
from app.persona.gms_errors import ModelNotConfiguredError
from app.persona.cli_provider import get_reply_generator
from app.persona.cli_schemas import ChatRequest
from app.persona.prompt_builder import load_system_prompt
from app.persona.character_settings import get_character_settings_provider
from app.persona.history_limits import MAX_HISTORY_MESSAGES
from app.persona.generation_audit import PROMPT_TEMPLATE_VERSION

def cli_messages(character, history, *, text, prompt_mode="current"):
    body = ChatRequest(character_id=character, message=text, history=[])
    provider = get_character_settings_provider()
    if prompt_mode == "current":
        system = load_system_prompt(body.character_id, provider)
    elif prompt_mode == "profile-only":
        system = provider.get(character).profile
    else:
        raise ValueError("unknown prompt comparison mode")
    return [{"role": "system", "content": system},
            *[dict(m) for m in history[-MAX_HISTORY_MESSAGES:]],
            {"role": "user", "content": text}]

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

async def run(character: str, *, stream: bool = True, opening: bool = False, diagnostics: bool = True, prompt_mode: str = "current", show_metrics: bool = True):
    if prompt_mode not in ("current", "profile-only"):
        raise ValueError("unknown prompt comparison mode")
    if prompt_mode == "profile-only":
        opening = False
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

    async def turn(*, text):
        started = perf_counter()
        preview_started = False
        first_text_at = None
        stage = "input"
        try:
            messages = cli_messages(character, history, text=text, prompt_mode=prompt_mode)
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
            print(f"[event=user, model={result.model or 'unknown'}, input={result.prompt_tokens}, output={result.completion_tokens}, prepare_ms={(prepared-started)*1000:.1f}, gms_ms={(completed-prepared)*1000:.0f}, first_text_ms={round((first_text_at-prepared)*1000) if first_text_at is not None else 'buffered'}]")
        history.extend([{"role": "user", "content": text}, {"role": "assistant", "content": result.text}])
        del history[:-MAX_HISTORY_MESSAGES]
        return True

    async with generator.connection():
        print(f"[prompt_mode={prompt_mode}, character={character}, model={generator.settings.gms_model}, prompt_version={PROMPT_TEMPLATE_VERSION}]")
        print("/reset: clear local history; /quit: exit")
        while True:
            try:
                text = input("나: ").strip()
            except (EOFError, KeyboardInterrupt): break
            if text == "/quit": break
            if text == "/reset":
                history.clear()
                continue
            if text: await turn(text=text)
    return 0

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--character", choices=["ayaa", "komi", "niah"], required=True)
    parser.add_argument("--no-stream", action="store_true")
    parser.add_argument("--prompt-mode", choices=["current", "profile-only"], default="current")
    parser.add_argument("--hide-metrics", action="store_true")
    parser.add_argument("--no-diagnostics", action="store_true")
    args = parser.parse_args()
    raise SystemExit(asyncio.run(run(args.character, stream=not args.no_stream,
        prompt_mode=args.prompt_mode, show_metrics=not args.hide_metrics, diagnostics=not args.no_diagnostics)))

if __name__ == "__main__": main()
