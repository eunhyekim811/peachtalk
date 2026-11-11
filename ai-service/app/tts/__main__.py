"""Run the two-provider TTS pipeline from the AI service directory."""

import argparse
import asyncio
import os
from pathlib import Path

import httpx

from app.tts.pipeline import TtsError, synthesize


async def _run(args):
    async with httpx.AsyncClient() as client:
        wav = await synthesize(
            args.text, args.voice_id,
            gms_url=os.getenv("TTS_GMS_URL", ""),
            gms_key=os.getenv("GMS_API_KEY", ""),
            gms_model=os.getenv("TTS_GMS_MODEL", ""),
            gms_voice=os.getenv("TTS_GMS_VOICE", ""),
            runpod_url=os.getenv("TTS_RUNPOD_URL", ""),
            runpod_token=os.getenv("TTS_RUNPOD_TOKEN", ""),
            client=client,
            emotion=args.emotion,
        )
    with args.output.open("xb") as output:
        output.write(wav)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--text", required=True)
    parser.add_argument("--voice-id", required=True)
    parser.add_argument("--emotion")
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    try:
        asyncio.run(_run(args))
    except (TtsError, OSError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
