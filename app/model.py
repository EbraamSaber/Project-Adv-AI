"""
Model loading and inference for the local xBD demo.

Everything here is defensive on purpose: if torch, the checkpoint or
src/models.py is missing, the app says so in one clear sentence instead of
showing a traceback.
"""

from __future__ import annotations

import base64
import io
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

CLASS_NAMES = ["background", "no-damage", "minor", "major", "destroyed"]
CLASS_HEX = ["#101B2B", "#12A594", "#DBAA22", "#D35F22", "#982D63"]
SIZE = 512

CHECKPOINTS = [
    "outputs/checkpoints/unet_best.pt",
    "outputs/checkpoints/unet_best.pth",
    "outputs/checkpoints/best_unet.pt",
    "outputs/checkpoints/best.pt",
    "outputs/unet_best.pt",
    "checkpoints/unet_best.pt",
]

STATE = {
    "ok": False,
    "reason": "not loaded yet",
    "checkpoint": None,
    "arch": "unet",
    "device": "cpu",
    "in_channels": 3,
    "torch": None,
}


def _find_checkpoint():
    for rel in CHECKPOINTS:
        p = ROOT / rel
        if p.is_file():
            return p
    for pattern in ("outputs/**/*.pt", "outputs/**/*.pth"):
        for p in sorted(ROOT.glob(pattern)):
            if p.is_file():
                return p
    return None


def _import_builder():
    try:
        from src.models import build_model  # noqa: WPS433
        return build_model, "src.models.build_model"
    except Exception:
        pass
    try:
        from src.models import UNet  # noqa: WPS433
        return UNet, "src.models.UNet"
    except Exception as exc:
        raise RuntimeError(
            "could not import build_model (or UNet) from src/models.py: %s. "
            "Run the app from the project root, next to src/." % exc
        )


def _try_build(builder, name, torch):
    import inspect

    attempts = [
        # src/models.py: build_model(name, encoder, encoder_weights); weights come from the checkpoint
        ("unet, encoder_weights=None", lambda: builder("unet", encoder_weights=None)),
        ("unet, num_classes=5", lambda: builder("unet", num_classes=5)),
        ("arch=unet, num_classes=5", lambda: builder(arch="unet", num_classes=5)),
        ("num_classes=5", lambda: builder(num_classes=5)),
        ("unet, 5", lambda: builder("unet", 5)),
        ("num_classes=5, in_channels=6", lambda: builder(num_classes=5, in_channels=6)),
        ("no arguments", lambda: builder()),
    ]
    errors = []
    for label, call in attempts:
        try:
            obj = call()
        except Exception as exc:
            errors.append("%s -> %s" % (label, exc))
            continue
        if isinstance(obj, torch.nn.Module):
            return obj, label
        errors.append("%s -> returned %s, not an nn.Module" % (label, type(obj).__name__))
    try:
        sig = str(inspect.signature(builder))
    except (TypeError, ValueError):
        sig = "(unknown)"
    raise RuntimeError(
        "could not call %s with any of the usual signatures (it takes %s). "
        "Tried: %s" % (name, sig, "; ".join(errors[:3]))
    )


def _first_conv_in_channels(model):
    try:
        import torch
        for module in model.modules():
            if isinstance(module, torch.nn.Conv2d):
                return int(module.in_channels)
    except Exception:
        pass
    return 3


def load():
    """Load once, remember the result, never raise."""
    if STATE["ok"]:
        return STATE
    if STATE["reason"] not in ("not loaded yet",):
        return STATE

    try:
        import torch
    except Exception as exc:
        STATE["reason"] = (
            "torch is not installed in this Python: %s. "
            "Activate the environment you trained in, or pip install torch." % exc
        )
        return STATE

    STATE["torch"] = torch
    device = "cuda" if torch.cuda.is_available() else "cpu"
    STATE["device"] = device

    ckpt = _find_checkpoint()
    if ckpt is None:
        STATE["reason"] = (
            "no checkpoint found. Looked for outputs/checkpoints/unet_best.pt and any "
            ".pt/.pth under outputs/. Train the U-Net first, or copy the checkpoint in."
        )
        return STATE
    STATE["checkpoint"] = str(ckpt.relative_to(ROOT))

    try:
        builder, name = _import_builder()
        model, label = _try_build(builder, name, torch)
    except Exception as exc:
        STATE["reason"] = str(exc)
        return STATE

    try:
        try:
            blob = torch.load(str(ckpt), map_location="cpu")
        except TypeError:
            blob = torch.load(str(ckpt), map_location="cpu", weights_only=False)

        weights = blob
        if isinstance(blob, dict):
            for key in ("state_dict", "model_state_dict", "model", "weights"):
                if key in blob and isinstance(blob[key], dict):
                    weights = blob[key]
                    break
        if not isinstance(weights, dict):
            raise RuntimeError("the checkpoint does not contain a state dict")

        cleaned = {}
        for k, v in weights.items():
            cleaned[k[7:] if k.startswith("module.") else k] = v
        try:
            model.load_state_dict(cleaned, strict=True)
        except Exception:
            missing, unexpected = model.load_state_dict(cleaned, strict=False)
            if len(missing) > 6 or len(unexpected) > 6:
                raise RuntimeError(
                    "the checkpoint does not match the model built from src/models.py "
                    "(%d missing keys, %d unexpected). Check that build_model returns the "
                    "same architecture you trained." % (len(missing), len(unexpected))
                )
    except Exception as exc:
        STATE["reason"] = "could not load %s: %s" % (STATE["checkpoint"], exc)
        return STATE

    model.eval()
    try:
        model.to(device)
    except Exception:
        pass

    STATE["model"] = model
    STATE["in_channels"] = _first_conv_in_channels(model)
    STATE["ok"] = True
    STATE["reason"] = ""
    return STATE


def status():
    load()
    return {
        "ok": STATE["ok"],
        "reason": STATE["reason"],
        "checkpoint": STATE["checkpoint"],
        "device": STATE["device"],
        "in_channels": STATE["in_channels"],
        "classes": CLASS_NAMES,
        "classes_hex": CLASS_HEX,
    }


def _to_tensor(image_bytes, torch):
    from PIL import Image
    import numpy as np

    img = Image.open(io.BytesIO(image_bytes)).convert("RGB").resize((SIZE, SIZE), Image.BILINEAR)
    # Same preprocessing as training (src/dataset.py): scale to 0-1, no mean/std normalisation.
    arr = np.asarray(img).astype("float32") / 255.0
    return torch.from_numpy(arr).permute(2, 0, 1).unsqueeze(0), img


def _png_data_url(img):
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def predict(post_bytes, pre_bytes=None):
    state = load()
    if not state["ok"]:
        raise RuntimeError(state["reason"])

    import numpy as np
    import torch
    from PIL import Image

    started = time.time()
    post_t, post_img = _to_tensor(post_bytes, torch)
    pre_t, _ = _to_tensor(pre_bytes if pre_bytes else post_bytes, torch)

    notes = []
    if state["in_channels"] == 6:
        x = torch.cat([pre_t, post_t], dim=1)
        if not pre_bytes:
            notes.append("no pre-event image was given, so the post image was used for both inputs")
    elif state["in_channels"] == 3:
        x = post_t
        if pre_bytes:
            notes.append("this checkpoint takes a single image, so the pre-event image was ignored")
    else:
        raise RuntimeError(
            "the model expects %d input channels, which this demo does not know how to build. "
            "It supports 3 (post only) or 6 (pre + post)." % state["in_channels"]
        )

    model = state["model"]
    x = x.to(state["device"])
    with torch.no_grad():
        out = model(x)
    if isinstance(out, (list, tuple)):
        out = out[0]
    if isinstance(out, dict):
        for v in out.values():
            if torch.is_tensor(v):
                out = v
                break
    if not torch.is_tensor(out):
        raise RuntimeError("the model returned %s, expected a tensor" % type(out).__name__)

    if out.dim() == 4 and out.shape[1] > 1:
        mask = out.argmax(dim=1)[0].to("cpu").numpy().astype("uint8")
    elif out.dim() == 4:
        mask = (out[0, 0].to("cpu").numpy() > 0.5).astype("uint8")
    elif out.dim() == 3:
        mask = out.argmax(dim=0).to("cpu").numpy().astype("uint8")
    else:
        raise RuntimeError("unexpected output shape %s" % (tuple(out.shape),))

    palette = np.array([[int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)] for h in CLASS_HEX], dtype="uint8")
    mask_rgb = palette[np.clip(mask, 0, 4)]
    mask_img = Image.fromarray(mask_rgb, mode="RGB")

    base = post_img.convert("RGB")
    overlay = Image.blend(base, mask_img, 0.55)

    counts = np.bincount(mask.ravel(), minlength=5)[:5].astype("float64")
    total = float(counts.sum()) or 1.0
    shares = [
        {"name": CLASS_NAMES[i], "hex": CLASS_HEX[i], "share": round(100.0 * counts[i] / total, 2)}
        for i in range(5)
    ]

    return {
        "ok": True,
        "overlay": _png_data_url(overlay),
        "mask": _png_data_url(mask_img),
        "shares": shares,
        "building_share": round(100.0 - shares[0]["share"], 2),
        "top_class": max(shares, key=lambda s: s["share"])["name"],
        "ms": int((time.time() - started) * 1000),
        "device": state["device"],
        "checkpoint": state["checkpoint"],
        "notes": notes,
    }
