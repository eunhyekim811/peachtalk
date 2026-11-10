from unittest.mock import AsyncMock, Mock

import pytest
from botocore.exceptions import NoCredentialsError
from fastapi.testclient import TestClient

from app.tts import router
from app.tts.pipeline import TtsError
from main import app


@pytest.fixture
def voice_request(monkeypatch):
    monkeypatch.setenv("STORAGE_S3_BUCKET", "test-audio")
    synthesize = AsyncMock(return_value=b"test-wav")
    store = Mock()
    monkeypatch.setattr(router, "synthesize", synthesize)
    monkeypatch.setattr(router, "_store_wav", store)
    body = {
        "userId": 1, "characterId": 2, "messageId": 3,
        "text": "반가워.", "emotion": "happy", "voiceId": "ayaa_voice",
    }
    return body, synthesize, store


@pytest.mark.parametrize("voice_id", ["ayaa_voice", "komi_voice", "niah_voice"])
def test_voice_id_reaches_pipeline_and_api_returns_storage_key(voice_request, voice_id):
    body, synthesize, store = voice_request
    response = TestClient(app).post("/tts", json={**body, "voiceId": voice_id})

    assert response.status_code == 200
    assert response.json() == {"storageKey": "chat-audio/2/3.wav", "contentType": "audio/wav"}
    assert synthesize.await_args.args == (body["text"], voice_id)
    assert synthesize.await_args.kwargs["emotion"] == body["emotion"]
    store.assert_called_once_with("test-audio", "chat-audio/2/3.wav", b"test-wav")


@pytest.mark.parametrize(("error_code", "status", "api_code"), [
    ("voice_not_configured", 422, "VOICE_NOT_CONFIGURED"),
    ("timeout", 504, "TTS_TIMEOUT"),
    ("upstream_failure", 502, "TTS_UPSTREAM_ERROR"),
    ("unavailable", 503, "TTS_UNAVAILABLE"),
])
def test_synthesis_error_uses_shared_api_contract(voice_request, error_code, status, api_code):
    body, synthesize, store = voice_request
    synthesize.side_effect = TtsError("runpod", error_code)

    response = TestClient(app).post("/tts", json=body)

    assert response.status_code == status
    assert response.json()["code"] == api_code
    store.assert_not_called()


def test_s3_failure_does_not_return_a_storage_key(voice_request):
    body, _, store = voice_request
    store.side_effect = NoCredentialsError()

    response = TestClient(app).post("/tts", json=body)

    assert response.status_code == 503
    assert response.json()["code"] == "TTS_UNAVAILABLE"
