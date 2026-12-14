"""
Local xBD demo: upload a satellite tile, get the damage mask back.

    pip install fastapi uvicorn python-multipart pillow
    uvicorn app.main:app --reload          (from the project root)
    then open http://127.0.0.1:8000

This needs torch and the trained checkpoint, so it runs on your machine only.
The site in website/ is static. When opened on this machine, its demo section calls this API.
"""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import UnidentifiedImageError

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import model as xbd_model  # noqa: E402

app = FastAPI(title="xBD building damage demo", docs_url="/api/docs", redoc_url=None)

# Only pages served from this machine may call the API.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["GET", "POST"],
)

app.mount("/static", StaticFiles(directory=str(HERE / "static")), name="static")


@app.get("/")
def index():
    return FileResponse(str(HERE / "templates" / "index.html"))


@app.get("/api/health")
def health():
    return JSONResponse(xbd_model.status())


@app.post("/api/predict")
def predict(post: UploadFile = File(...), pre: UploadFile = File(None)):
    try:
        post_bytes = post.file.read()
        pre_bytes = pre.file.read() if pre is not None and pre.filename else None
        if not post_bytes:
            return JSONResponse(status_code=400, content={"ok": False, "error": "the post-event image was empty"})
        result = xbd_model.predict(post_bytes, pre_bytes)
        return JSONResponse(result)
    except UnidentifiedImageError:
        return JSONResponse(status_code=400, content={"ok": False, "error": "that file is not a readable image"})
    except RuntimeError as exc:
        return JSONResponse(status_code=503, content={"ok": False, "error": str(exc)})
    except Exception as exc:  # never leak a traceback into the page
        return JSONResponse(
            status_code=500,
            content={"ok": False, "error": "%s: %s" % (type(exc).__name__, exc)},
        )
