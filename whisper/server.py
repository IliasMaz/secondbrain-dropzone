import os
from tempfile import NamedTemporaryFile

from fastapi import FastAPI, File, UploadFile

app = FastAPI()
_model = None


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def get_model():
    global _model
    if _model is None:
        from faster_whisper import WhisperModel

        _model = WhisperModel(
            os.environ.get("WHISPER_MODEL", "base"),
            device=os.environ.get("WHISPER_DEVICE", "cpu"),
            compute_type=os.environ.get("WHISPER_COMPUTE_TYPE", "int8"),
            download_root=os.environ.get("WHISPER_DOWNLOAD_ROOT", "/models"),
        )
    return _model


@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)) -> dict[str, str]:
    suffix = os.path.splitext(file.filename or "audio.wav")[1] or ".wav"
    with NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(await file.read())
        path = tmp.name

    try:
        segments, _info = get_model().transcribe(path)
        text = " ".join(segment.text.strip() for segment in segments).strip()
    finally:
        os.unlink(path)

    return {"text": text}
