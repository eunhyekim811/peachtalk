from fastapi import FastAPI

app = FastAPI(title="PeachTalk AI Service")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
