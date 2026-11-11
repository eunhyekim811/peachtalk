"""Internal TTS endpoint called by the Spring API."""

import os
from typing import Annotated, Literal

import boto3
import httpx
from botocore.exceptions import BotoCoreError, ClientError
from fastapi import APIRouter
from pydantic import BaseModel, PositiveInt, StringConstraints
from starlette.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.core.errors import AppError
from app.tts.pipeline import TtsError, synthesize

router = APIRouter()
WAV_CONTENT_TYPE = "audio/wav"


class TtsRequest(BaseModel):
    userId: PositiveInt
    characterId: PositiveInt
    messageId: PositiveInt
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
    emotion: str | None = None
    voiceId: Annotated[str, StringConstraints(min_length=1, max_length=50, pattern=r"^[a-zA-Z0-9_-]+$")]


class TtsResponse(BaseModel):
    storageKey: str
    contentType: Literal["audio/wav"] = WAV_CONTENT_TYPE


def _store_wav(bucket: str, key: str, wav: bytes) -> None:
    with boto3.client("s3", region_name=os.getenv("STORAGE_S3_REGION", "ap-northeast-2")) as s3:
        s3.put_object(Bucket=bucket, Key=key, Body=wav, ContentType=WAV_CONTENT_TYPE)


@router.post("/tts", response_model=TtsResponse)
async def create_voice(request: TtsRequest) -> TtsResponse:
    bucket = os.getenv("STORAGE_S3_BUCKET", "").strip()
    if not bucket:
        raise AppError("TTS_UNAVAILABLE", "음성 저장소가 설정되지 않았습니다.", 503)

    gms_key = get_settings().gms_api_key
    try:
        async with httpx.AsyncClient() as client:
            wav = await synthesize(
                request.text,
                request.voiceId,
                gms_url=os.getenv("TTS_GMS_URL", ""),
                gms_key=gms_key.get_secret_value() if gms_key else "",
                gms_model=os.getenv("TTS_GMS_MODEL", ""),
                gms_voice=os.getenv("TTS_GMS_VOICE", ""),
                runpod_url=os.getenv("TTS_RUNPOD_URL", ""),
                runpod_token=os.getenv("TTS_RUNPOD_TOKEN", ""),
                client=client,
                emotion=request.emotion,
            )
    except TtsError as error:
        if error.code == "voice_not_configured":
            raise AppError("VOICE_NOT_CONFIGURED", "등록되지 않은 음성입니다.", 422) from None
        if error.code == "timeout":
            raise AppError("TTS_TIMEOUT", "음성 합성 시간이 초과되었습니다.", 504) from None
        if error.code in {"not_configured", "unavailable"}:
            raise AppError("TTS_UNAVAILABLE", "음성 합성을 사용할 수 없습니다.", 503) from None
        raise AppError("TTS_UPSTREAM_ERROR", "음성 합성에 실패했습니다.", 502) from None

    key = f"chat-audio/{request.characterId}/{request.messageId}.wav"
    try:
        await run_in_threadpool(_store_wav, bucket, key, wav)
    except (BotoCoreError, ClientError):
        raise AppError("TTS_UNAVAILABLE", "음성 파일을 저장하지 못했습니다.", 503) from None
    return TtsResponse(storageKey=key)
