"""Preprocessing for the xBD building-damage project.

Label JSON -> 5-class damage mask, resize, and a disaster-stratified split.
"""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

# The xBD "train" folder (images/, labels/, targets/). Not part of the repository.
DATA_ROOT = Path(os.environ.get("XBD_DATA_ROOT", r"C:\xbd\train"))
IMG_DIR = DATA_ROOT / "images"
LBL_DIR = DATA_ROOT / "labels"
TGT_DIR = DATA_ROOT / "targets"

CLASSES = ["background", "no-damage", "minor", "major", "destroyed"]
SUBTYPE_TO_ID = {
    "no-damage": 1,
    "minor-damage": 2,
    "major-damage": 3,
    "destroyed": 4,
}
IGNORE_ID = 255
NUM_CLASSES = len(CLASSES)

try:
    _BILINEAR = Image.Resampling.BILINEAR
    _NEAREST = Image.Resampling.NEAREST
except AttributeError:
    _BILINEAR = Image.BILINEAR
    _NEAREST = Image.NEAREST


def list_ids():
    return sorted(
        p.name.replace("_post_disaster.png", "")
        for p in IMG_DIR.glob("*_post_disaster.png")
    )


def load_label(sid, phase="post"):
    return json.loads((LBL_DIR / f"{sid}_{phase}_disaster.json").read_text(encoding="utf-8"))


def wkt_to_rings(wkt):
    rings = []
    for ring in re.findall(r"\(([^()]+)\)", wkt):
        pts = re.findall(r"(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)", ring)
        if len(pts) >= 3:
            rings.append([(float(x), float(y)) for x, y in pts])
    return rings


def build_mask(sid, shape=(1024, 1024)):
    """0 background, 1 no-damage, 2 minor, 3 major, 4 destroyed, 255 ignore."""
    canvas = Image.new("L", shape, 0)
    draw = ImageDraw.Draw(canvas)
    for feat in load_label(sid)["features"]["xy"]:
        cls = SUBTYPE_TO_ID.get(feat["properties"].get("subtype"), IGNORE_ID)
        for ring in wkt_to_rings(feat["wkt"]):
            draw.polygon(ring, fill=cls)
    return np.array(canvas, dtype=np.uint8)


def load_image(sid, phase="post"):
    img = Image.open(IMG_DIR / f"{sid}_{phase}_disaster.png").convert("RGB")
    return np.array(img, dtype=np.uint8)


def resize_pair(img, mask, size):
    img_r = np.array(Image.fromarray(img).resize((size, size), _BILINEAR))
    mask_r = np.array(Image.fromarray(mask).resize((size, size), _NEAREST))
    return img_r, mask_r


def split_ids(ids, val_frac=0.15, seed=42):
    by_disaster = {}
    for sid in ids:
        by_disaster.setdefault(sid.split("_")[0], []).append(sid)

    rng = np.random.default_rng(seed)
    train, val = [], []
    for disaster, group in sorted(by_disaster.items()):
        group = sorted(group)
        rng.shuffle(group)
        n_val = max(1, int(round(len(group) * val_frac)))
        val.extend(group[:n_val])
        train.extend(group[n_val:])
    return sorted(train), sorted(val)