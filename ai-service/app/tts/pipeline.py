"""GMS speech generation followed by a private RunPod voice-conversion worker."""

import asyncio
import base64
import binascii
import io
import wave

import httpx

_AYAA_STYLE = (
    "가까운 사람에게 방금 있었던 일을 들려주듯 다정하고 또렷한 일상 한국어로 말해. "
    "편한 보통 대화 속도로 말하고, 평소 말하는 음높이 주변의 아주 좁은 범위에서 이어가. "
    "새 문장의 첫마디나 강조하는 단어에서도 음높이를 크게 바꾸지 않아. "
    "마지막 어미는 음을 올리거나 길게 끌지 않고 가볍고 부드럽게 맺어. "
    "다정함은 부드러운 발음과 담백한 호흡으로 전해."
)

_BASE_STYLE = (
    "Speak in everyday Korean as if talking to one person. "
    "Keep a comfortable conversational pace, with brief pauses at natural phrase boundaries."
)
_EMOTION_STYLES = {
    "happy": "Add a small lift in warmth and energy.",
    "surprised": "Sound briefly and genuinely surprised, then return to the speaker's usual rhythm.",
    "worried": "Sound gently concerned and attentive.",
    "shy": "Speak a touch more quietly, with a slight hesitation where it fits the phrasing.",
}
_DEFAULT_STYLE = "Natural conversational Korean, with short natural endings."
_DEFAULT_EMOTION_STYLES = {
    "neutral": "Speak evenly at a relaxed pace.",
    "happy": "Sound warmly pleased, with a light and slightly lively delivery.",
    "surprised": "React with a brief lift at the start, then settle into a natural tone.",
    "worried": "Sound gently concerned and sympathetic, with a soft voice and a slightly slower pace.",
    "shy": "Sound softly bashful, with a brief hesitation and a gentle delivery.",
}
_DECORATIVE_SYMBOLS = str.maketrans("", "", "♡♥☆★")


class TtsError(RuntimeError):
    def __init__(self, stage: str, code: str, *, upstream_status: int | None = None):
        self.stage = stage
        self.code = code
        self.upstream_status = upstream_status
        super().__init__(f"{stage}: {code}")


def wav_bytes(data: bytes, stage: str) -> bytes:
    try:
        with wave.open(io.BytesIO(data), "rb") as audio:
            if audio.getnframes() < 1 or not audio.readframes(1):
                raise ValueError
    except (wave.Error, EOFError, ValueError):
        raise TtsError(stage, "invalid_audio") from None
    return data


async def _post(client, stage, url, timeout, **kwargs):
    try:
        async with asyncio.timeout(timeout):
            response = await client.post(url, timeout=timeout, follow_redirects=False, **kwargs)
    except (TimeoutError, httpx.TimeoutException):
        raise TtsError(stage, "timeout") from None
    except httpx.RequestError:
        raise TtsError(stage, "unavailable") from None

    if response.status_code in (401, 403):
        raise TtsError(stage, "authentication_failed", upstream_status=response.status_code)
    if stage == "runpod" and response.status_code == 404:
        raise TtsError(stage, "voice_not_configured", upstream_status=response.status_code)
    if not response.is_success:
        raise TtsError(stage, "upstream_failure", upstream_status=response.status_code)
    return response


def _gms_audio(response):
    try:
        payload = response.json()
        blocks = [payload.get("output_audio"), *payload.get("outputs", [])]
        for step in payload.get("steps", []):
            blocks.extend(step.get("content", []))
        for block in blocks:
            if block and block.get("type", "audio") == "audio" and block.get("data"):
                return wav_bytes(base64.b64decode(block["data"], validate=True), "gms")
    except (AttributeError, ValueError, TypeError):
        pass
    raise TtsError("gms", "invalid_audio")


async def synthesize_niah(text, url, token, client):
    text = text.translate(_DECORATIVE_SYMBOLS).strip()
    if not text or len(text) > 1000:
        raise TtsError("input", "invalid_request")
    if not token:
        raise TtsError("config", "not_configured")
    response = await _post(
        client, "runpod", url, 90,
        headers={"Authorization": f"Bearer {token}", "Accept": "audio/wav"},
        json={"text": text},
    )
    return wav_bytes(response.content, "runpod")


async def synthesize(
    text: str,
    voice_id: str,
    *,
    gms_url: str,
    gms_key: str,
    gms_model: str,
    gms_voice: str,
    runpod_url: str,
    runpod_token: str,
    client: httpx.AsyncClient,
    emotion: str | None = None,
    voice_style: str = "",
    gms_timeout: float = 45,
    runpod_timeout: float = 90,
) -> bytes:
    """Return PCM WAV bytes for a voice ID configured on the worker."""
    text = text.strip()
    if not text or len(text) > 1000 or not voice_id.strip():
        raise TtsError("input", "invalid_request")
    voice_style = voice_style.strip()
    if voice_style:
        text = text.translate(_DECORATIVE_SYMBOLS).strip()
        if not text:
            raise TtsError("input", "invalid_request")
    if voice_id == "ayaa_voice" and not voice_style:
        text = text.translate(_DECORATIVE_SYMBOLS).strip()
        if not text:
            raise TtsError("input", "invalid_request")
    if not all((gms_url, gms_key, gms_model, gms_voice, runpod_url, runpod_token)):
        raise TtsError("config", "not_configured")

    if voice_style:
        style = " ".join(filter(None, (_BASE_STYLE, voice_style, _EMOTION_STYLES.get(emotion))))
    else:
        style = f"{_DEFAULT_STYLE} {_DEFAULT_EMOTION_STYLES.get(emotion, _DEFAULT_EMOTION_STYLES['neutral'])}"
    if voice_id == "ayaa_voice" and not voice_style:
        style = _AYAA_STYLE
    speech = await _post(
        client, "gms", gms_url, gms_timeout,
        headers={"x-goog-api-key": gms_key},
        json={
            "model": gms_model,
            "input": [{"type": "user_input", "content": [{
                "type": "text", "text": text,
                "annotations": [{"type": "speech_metadata",
                                 "style": style}],
            }]}],
            "response_format": {"type": "audio"},
            "generation_config": {"speech_config": [{"voice": gms_voice}]},
            "store": False,
        },
    )
    converted = await _post(
        client, "runpod", runpod_url, runpod_timeout,
        headers={"Authorization": f"Bearer {runpod_token}", "X-Voice-Id": voice_id,
                 "Content-Type": "audio/wav", "Accept": "audio/wav"},
        content=_gms_audio(speech),
    )
    return wav_bytes(converted.content, "runpod")
