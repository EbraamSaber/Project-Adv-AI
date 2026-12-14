"""Export the real imagery, masks, predictions and statistics the website shows.

Run after evaluate.py, from the project root, with the project environment:
    python website/scripts/export_assets.py
Writes only inside website/ (public/research and data).
"""
from __future__ import annotations

import base64
import json
import os
import re
from pathlib import Path

import numpy as np
import pandas as pd
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "website"
IMG = Path(os.environ.get("XBD_DATA_ROOT", r"C:\xbd\train")) / "images"
MASKS = ROOT / "outputs" / "masks"
METRICS = ROOT / "outputs" / "metrics"
TILES = SITE / "public" / "research" / "tiles"
DATA = SITE / "data"

# class id -> overlay colour (the same values as --c-* in app/globals.css)
COLOURS = {1: (18, 165, 148), 2: (219, 170, 34), 3: (211, 95, 34), 4: (152, 45, 99), 255: (170, 180, 186)}
MODELS = ["unet", "deeplabv3plus", "segformer", "maskrcnn"]

# Dataset imagery, one tile per disaster event (chosen by eye from the most damaged tiles)
EVENT_TILES = {
    "guatemala-volcano": "guatemala-volcano_00000023",
    "hurricane-florence": "hurricane-florence_00000459",
    "hurricane-harvey": "hurricane-harvey_00000434",
    "hurricane-matthew": "hurricane-matthew_00000089",
    "hurricane-michael": "hurricane-michael_00000404",
    "mexico-earthquake": "mexico-earthquake_00000118",
    "midwest-flooding": "midwest-flooding_00000340",
    "palu-tsunami": "palu-tsunami_00000182",
    "santa-rosa-wildfire": "santa-rosa-wildfire_00000084",
    "socal-fire": "socal-fire_00001245",
}
EXTRA_TILES = ["palu-tsunami_00000118"]


def event_of(sid):
    return sid.rsplit("_", 1)[0]


def save_overlay(mask, path):
    rgba = np.zeros((*mask.shape, 4), dtype=np.uint8)
    for cid, rgb in COLOURS.items():
        rgba[mask == cid] = (*rgb, 255)
    Image.fromarray(rgba, "RGBA").save(path, optimize=True)


def save_photos(sid):
    for phase in ("pre", "post"):
        img = Image.open(IMG / f"{sid}_{phase}_disaster.png").convert("RGB")
        img.save(TILES / f"{sid}_{phase}.webp", quality=80, method=6)
        img.resize((480, 480), Image.LANCZOS).save(TILES / f"{sid}_{phase}_sm.webp", quality=76, method=6)


def tile_info(sid, gt, split):
    n = gt.size
    return {
        "id": sid, "event": event_of(sid), "split": split,
        "shares": {str(c): round(float((gt == c).sum()) / n * 100, 2) for c in (1, 2, 3, 4, 255)},
    }


def tile_score(gt, pred):
    """Mean IoU over the damage classes that have at least 200 ground-truth pixels."""
    valid = gt != 255
    ious = []
    for c in (1, 2, 3, 4):
        g = (gt == c) & valid
        if g.sum() < 200:
            continue
        p = (pred == c) & valid
        ious.append(float((g & p).sum()) / float((g | p).sum()))
    return float(np.mean(ious)) if ious else None


def pick_gallery(cache, ids, per_group=3):
    """Strongest, median and weakest validation tiles by SegFormer score, one per event per group."""
    scored = []
    for i, sid in enumerate(ids):
        gt = cache["gt"][i]
        if ((gt >= 1) & (gt <= 4)).mean() < 0.03:
            continue
        post = np.asarray(Image.open(IMG / f"{sid}_post_disaster.png").convert("L").resize((64, 64)))
        if (post < 4).mean() > 0.02:  # skip tiles with large no-data borders
            continue
        score = tile_score(gt, cache["segformer"][i])
        if score is not None:
            scored.append((score, sid, i))
    scored.sort(reverse=True)
    mid = len(scored) // 2
    median_order = sorted(range(len(scored)), key=lambda k: abs(k - mid))
    orders = {"strongest": scored, "typical": [scored[k] for k in median_order], "weakest": scored[::-1]}
    chosen, used = [], set()
    for group, ordered in orders.items():
        events = set()
        for _, sid, i in ordered:
            if sid in used or event_of(sid) in events:
                continue
            chosen.append((group, sid, i))
            used.add(sid)
            events.add(event_of(sid))
            if len(events) == per_group:
                break
    return chosen, len(scored)


def notebook_outputs(name):
    cells = json.loads((ROOT / "notebooks" / name).read_text(encoding="utf-8"))["cells"]
    for cell in cells:
        source = "".join(cell["source"])
        text = ""
        for out in cell.get("outputs", []):
            text += "".join(out.get("text", [])) + "".join(out.get("data", {}).get("text/plain", []))
        yield source, text


def training_history():
    """Read the per-epoch log lines the notebooks printed."""
    history = {}
    line = re.compile(r"epoch (\d+): loss ([\d.]+) \| mIoU ([\d.]+) \| mF1 ([\d.]+)")

    def rows(text):
        return [{"epoch": int(e), "loss": float(l), "mIoU": float(i), "mF1": float(f)}
                for e, l, i, f in line.findall(text)]

    for source, text in notebook_outputs("03_UNet.ipynb"):
        if rows(text):
            history["unet"] = rows(text)
            break
    for source, text in notebook_outputs("04_DeepLab.ipynb"):
        for name in ("deeplabv3plus", "segformer"):
            if f'MODEL_NAME = "{name}"' in source and rows(text):
                history[name] = rows(text)
    for source, text in notebook_outputs("05_MaskRCNN.ipynb"):
        m = re.search(r"epoch 1: loss ([\d.]+) \|", text)
        if m:
            history["maskrcnn"] = [{"epoch": 1, "loss": float(m.group(1))}]
    return history


def knn_result():
    for source, text in notebook_outputs("05_MaskRCNN.ipynb"):
        if "KNeighborsClassifier" not in source:
            continue
        rows = re.findall(r"^\d\s+(background|no-damage|minor|major|destroyed|mean)\s+([\d.]+)\s+([\d.]+)", text, re.M)
        return {
            "classes": [{"class": c, "iou": float(i), "f1": float(f)} for c, i, f in rows if c != "mean"],
            "mIoU": next(float(i) for c, i, f in rows if c == "mean"),
            "mF1": next(float(f) for c, i, f in rows if c == "mean"),
            "trainPixels": 300000, "trainImages": 100, "valImages": 50, "k": 5, "pixelsPerImage": 3000,
        }
    raise RuntimeError("KNN output not found in notebook 05")


def export_figures():
    """Two original research figures, copied as the notebooks produced them."""
    figures = SITE / "public" / "research" / "figures"
    figures.mkdir(parents=True, exist_ok=True)
    cell = json.loads((ROOT / "notebooks" / "02_Preprocessing.ipynb").read_text(encoding="utf-8"))["cells"][2]
    png = next(o["data"]["image/png"] for o in cell["outputs"] if "image/png" in o.get("data", {}))
    (figures / "mask-validation.png").write_bytes(base64.b64decode(png))
    Image.open(ROOT / "outputs" / "predictions" / "unet_examples.png").convert("RGB").save(
        figures / "unet-examples.webp", quality=85)


def use_csv_values():
    """Show IoU, F1 and recall exactly as the project's metric files report them.

    evaluate.py re-runs the checkpoints; its values can differ from the files in the last
    decimal. Precision, accuracy and the confusion matrices exist only in the re-run.
    """
    path = DATA / "evaluation.json"
    data = json.loads(path.read_text())
    for name, model in data["models"].items():
        csv = pd.read_csv(METRICS / f"{name}_metrics.csv")
        for row, (_, ref) in zip(model["classes"], csv[csv["class"] != "mean"].iterrows()):
            for key in ("iou", "f1", "recall"):
                if abs(row[key] - ref[key]) > 0.001:
                    raise RuntimeError(f"{name} {row['class']} {key}: re-run {row[key]} vs file {ref[key]}")
                row[key] = float(ref[key])
    path.write_text(json.dumps(data, indent=1))


def main():
    TILES.mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)
    for old in TILES.glob("*"):
        old.unlink()
    split = json.loads((METRICS / "split.json").read_text())
    val = set(split["val"])
    cache = np.load(SITE / ".cache" / "predictions.npz")
    ids = [str(s) for s in cache["ids"]]

    tiles = {}
    for sid in [*EVENT_TILES.values(), *EXTRA_TILES]:
        gt = np.array(Image.open(MASKS / f"{sid}_mask.png").convert("L"))
        save_photos(sid)
        save_overlay(gt, TILES / f"{sid}_gt.png")
        tiles[sid] = tile_info(sid, gt, "validation" if sid in val else "training")

    chosen, eligible = pick_gallery(cache, ids)
    gallery = []
    for group, sid, i in chosen:
        gt = cache["gt"][i]
        save_photos(sid)
        save_overlay(gt, TILES / f"{sid}_gt.png")
        info = tile_info(sid, gt, "validation")
        info["group"] = group
        info["scores"] = {}
        for m in MODELS:
            save_overlay(cache[m][i], TILES / f"{sid}_{m}.png")
            score = tile_score(gt, cache[m][i])
            info["scores"][m] = None if score is None else round(score, 4)
        gallery.append(info)

    eda = json.loads((METRICS / "eda_summary.json").read_text())
    comp = pd.read_csv(METRICS / "damage_composition_by_disaster.csv")
    events = []
    for _, row in comp.iterrows():
        name = row["disaster"]
        tr = sum(event_of(s) == name for s in split["train"])
        va = sum(event_of(s) == name for s in split["val"])
        events.append({
            "id": name, "pairs": tr + va, "train": tr, "val": va, "tile": EVENT_TILES[name],
            "composition": [float(row[c]) for c in
                            ("no-damage", "minor-damage", "major-damage", "destroyed", "un-classified")],
        })

    (DATA / "tiles.json").write_text(json.dumps(tiles, indent=1))
    (DATA / "gallery.json").write_text(json.dumps({"eligible": eligible, "items": gallery}, indent=1))
    (DATA / "dataset.json").write_text(json.dumps(
        {**eda, "train": len(split["train"]), "val": len(split["val"]), "events": events}, indent=1))
    (DATA / "history.json").write_text(json.dumps(training_history(), indent=1))
    (DATA / "knn.json").write_text(json.dumps(knn_result(), indent=1))

    export_figures()
    use_csv_values()
    size = sum(p.stat().st_size for p in TILES.iterdir()) / 1e6
    print(f"eligible gallery tiles: {eligible}")
    for g in gallery:
        print(g["group"], g["id"], g["scores"])
    print(f"{len(list(TILES.iterdir()))} files, {size:.1f} MB")
    print({k: len(v) for k, v in training_history().items()}, knn_result()["mIoU"])


if __name__ == "__main__":
    main()
