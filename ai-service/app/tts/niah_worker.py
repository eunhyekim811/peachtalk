"""Private RunPod endpoint for direct Niah synthesis."""

import asyncio
from functools import lru_cache
import hmac
import io
import os
from typing import Annotated

from fastapi import FastAPI, Header, HTTPException, Response
import numpy as np
from pydantic import BaseModel, StringConstraints
import soundfile as sf
from starlette.concurrency import run_in_threadpool

app = FastAPI()
synthesis_lock = asyncio.Lock()
STYLE = "(가까운 사람과 일상 대화하듯 담담하게 말해. 노래하지 말고 모음을 짧고 자연스럽게 맺어.)(가까운 사람에게 조용히 말을 건네듯, 편안한 보통 속도로 또렷하게 말해. 문장이 끝날 때 한 박자 쉬고 다음 말을 이어가. 기쁜 말은 은근히 다정하게, 속상한 말은 부드럽게 전해. 어느 감정이든 평소 말하는 속도와 음높이를 유지해. 마지막은 편안하게 내려놓듯 맺어.)"


class SpeechRequest(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


@lru_cache(maxsize=1)
def _model():
    from voxcpm import VoxCPM

    return VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False, optimize=False)


def _synthesize(text: str) -> bytes:
    model = _model()
    samples = model.generate(
        text=STYLE + text, reference_wav_path=os.environ["TTS_NIAH_REFERENCE_WAV"],
        inference_timesteps=16,
    )
    if not len(samples) or not np.isfinite(samples).all():
        raise ValueError("invalid audio")
    output = io.BytesIO()
    sf.write(output, samples, model.tts_model.sample_rate, format="WAV", subtype="PCM_16")
    return output.getvalue()


@app.post("/synthesize")
async def synthesize(request: SpeechRequest, authorization: str = Header("")):
    token = os.environ.get("TTS_RUNPOD_TOKEN")
    if not token or not os.environ.get("TTS_NIAH_REFERENCE_WAV"):
        raise HTTPException(503)
    if not hmac.compare_digest(authorization.encode(), f"Bearer {token}".encode()):
        raise HTTPException(401)
    try:
        async with synthesis_lock:
            audio = await run_in_threadpool(_synthesize, request.text)
    except Exception:
        raise HTTPException(502, "voice_synthesis_failed") from None
    return Response(audio, media_type="audio/wav")
