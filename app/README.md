# app/ — the local demo (runs on your machine only)

**This app is not deployed with the website.** The website in `website/` is static; this app
loads the `.pt` checkpoint with torch and runs on your machine. The website's demo section
connects to it when both run locally.

## Run it

From the project root (the folder that has `src/`, `outputs/`, `app/`):

```
pip install fastapi uvicorn python-multipart pillow
uvicorn app.main:app --reload
```

Open <http://127.0.0.1:8000>.

On Windows PowerShell the same two commands work. If `uvicorn` is not on PATH:

```
python -m uvicorn app.main:app --reload
```

## What it does

- `GET /` — the page: two file inputs (post-event required, pre-event optional).
- `GET /api/health` — is torch there, is the checkpoint there, which device.
- `POST /api/predict` — takes the tile(s), resizes to 512x512, runs the model, returns the
  coloured mask, the mask blended over the tile, and the share of each of the five classes.

Colours match the website: background `#101B2B`, no-damage `#12A594`, minor `#DBAA22`,
major `#D35F22`, destroyed `#982D63`.

## Which checkpoint it loads

In order, the first one that exists:

```
outputs/checkpoints/unet_best.pt
outputs/checkpoints/unet_best.pth
outputs/checkpoints/best_unet.pt
outputs/checkpoints/best.pt
outputs/unet_best.pt
checkpoints/unet_best.pt
then any .pt / .pth under outputs/
```

The model is built with `build_model` from `src/models.py`. The app tries the usual call
signatures (`build_model("unet", num_classes=5)`, `build_model(num_classes=5)`, ...) and
uses the first that returns a `torch.nn.Module`. If none work, the page says which
signature your `build_model` takes so you can adjust one line in `app/model.py`.

## When something is missing

The app never shows a traceback. Every failure becomes one sentence on the page:

- no torch -> "torch is not installed in this Python: ... activate the environment you trained in"
- no checkpoint -> "no checkpoint found. Looked for outputs/checkpoints/unet_best.pt ..."
- state dict mismatch -> "the checkpoint does not match the model built from src/models.py"

## Notes

- Input is scaled to 0-1 with no mean/std normalisation, matching training (`src/dataset.py`).
- 3-channel checkpoints get the post-event tile; 6-channel checkpoints get pre and post
  concatenated. If you upload only the post tile, it is used for both and the page says so.
