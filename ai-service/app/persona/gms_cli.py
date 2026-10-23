"""GMS CLI persona conversation. No HTTP API, diagnostics or initiative timer."""
import argparse
import asyncio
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

async def run(character, *, stream=True, prompt_mode="current", show_metrics=True):
    history = []
    try:
        generator = get_reply_generator()
    except Exception:
        print("GMS configuration is required. Check your local settings.")
        return 1
    async with generator.connection():
        print(f"[prompt_mode={prompt_mode}, character={character}, model={generator.settings.gms_model}, prompt_version={PROMPT_TEMPLATE_VERSION}]")
        print("/reset: clear local history; /quit: exit")
        while True:
            try:
                text = input("나: ").strip()
            except (EOFError, KeyboardInterrupt):
                break
            if text == "/quit": break
            if text == "/reset":
                history.clear()
                continue
            if not text: continue
            preview = False
            def display(delta):
                nonlocal preview
                if not delta: return
                if not preview:
                    print(f"{character}: ", end="", flush=True)
                    preview = True
                print(delta, end="", flush=True)
            try:
                messages = cli_messages(character, history, text=text, prompt_mode=prompt_mode)
                if stream and generator.settings.gms_protocol == "responses":
                    result = await generator.stream_result(messages, display)
                    print()
                else:
                    result = await generator.generate_result(messages)
            except Exception:
                if preview: print()
                print("Request failed. The unfinished reply was not added to history.")
                continue
            if not preview: print(f"{character}: {result.text}")
            if show_metrics:
                print(f"[model={result.model or 'unknown'}, input={result.prompt_tokens}, output={result.completion_tokens}]")
            history.extend([{"role": "user", "content": text}, {"role": "assistant", "content": result.text}])
            del history[:-MAX_HISTORY_MESSAGES]
    return 0

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--character", choices=["ayaa", "komi", "niah"], required=True)
    parser.add_argument("--no-stream", action="store_true")
    parser.add_argument("--prompt-mode", choices=["current", "profile-only"], default="current")
    parser.add_argument("--hide-metrics", action="store_true")
    args = parser.parse_args()
    raise SystemExit(asyncio.run(run(args.character, stream=not args.no_stream,
        prompt_mode=args.prompt_mode, show_metrics=not args.hide_metrics)))

if __name__ == "__main__": main()
