"""Re-evaluate the saved checkpoints on the validation split.

Read-only with respect to the ML project: it loads src/, the checkpoints, the masks
and the dataset, and writes only website/data/evaluation.json and
website/.cache/predictions.npz (used by export_assets.py).

    python website/scripts/evaluate.py      (project environment, from the project root)
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch
from PIL import Image
from torchvision.models.detection import maskrcnn_resnet50_fpn_v2
from torchvision.models.detection.faster_rcnn import FastRCNNPredictor
from torchvision.models.detection.mask_rcnn import MaskRCNNPredictor

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from src.evaluation import CLASSES, SegmentationMetrics  # noqa: E402
from src.models import build_model, count_params  # noqa: E402
from src.preprocessing import load_image  # noqa: E402

OUT = ROOT / "website" / "data" / "evaluation.json"
CACHE = ROOT / "website" / ".cache" / "predictions.npz"
CKPT = ROOT / "outputs" / "checkpoints"
MASKS = ROOT / "outputs" / "masks"
SIZE = 512
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
IMAGENET_MEAN = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
IMAGENET_STD = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)


def load_maskrcnn():
    model = maskrcnn_resnet50_fpn_v2(weights=None, weights_backbone=None)
    model.transform.min_size = (SIZE,)
    model.transform.max_size = SIZE
    model.roi_heads.box_predictor = FastRCNNPredictor(
        model.roi_heads.box_predictor.cls_score.in_features, 5)
    model.roi_heads.mask_predictor = MaskRCNNPredictor(
        model.roi_heads.mask_predictor.conv5_mask.in_channels, 256, 5)
    return model


def read_image(sid):
    img = Image.fromarray(load_image(sid, "post")).resize((SIZE, SIZE), Image.BILINEAR)
    return torch.from_numpy(np.array(img).transpose(2, 0, 1).astype(np.float32) / 255.0)


def predict(name, model, batch):
    """Return uint8 class maps [N, S, S], using each notebook's inference rule."""
    if name == "maskrcnn":
        out = []
        for res in model([x.to(DEVICE) for x in batch]):
            sem = torch.zeros((SIZE, SIZE), dtype=torch.uint8, device=DEVICE)
            for mask, label in zip(res["masks"], res["labels"]):
                sem[mask[0] > 0.5] = int(label)
            out.append(sem.cpu().numpy())
        return np.stack(out)
    return model(batch.to(DEVICE)).argmax(1).to(torch.uint8).cpu().numpy()


def summarise(met):
    mat = met.mat.astype(float)
    tp = np.diag(mat)
    precision = tp / np.maximum(mat.sum(0), 1)
    df = met.compute()
    classes = []
    for i, cls in enumerate(CLASSES):
        row = df.iloc[i]
        classes.append({
            "class": cls, "iou": float(row["iou"]), "f1": float(row["f1"]),
            "recall": float(row["recall"]), "precision": round(float(precision[i]), 4),
            "support": int(row["support"]),
        })
    mean = df.iloc[-1]
    return {
        "mIoU": float(mean["iou"]), "mF1": float(mean["f1"]), "mRecall": float(mean["recall"]),
        "mPrecision": round(float(precision[1:].mean()), 4),
        "pixelAccuracy": round(float(tp.sum() / mat.sum()), 4),
        "classes": classes, "confusion": met.mat.tolist(),
    }


@torch.no_grad()
def main():
    split = json.loads((ROOT / "outputs" / "metrics" / "split.json").read_text())
    val_ids = split["val"]
    gts = np.stack([np.array(Image.open(MASKS / f"{s}_mask.png").convert("L")) for s in val_ids])
    all_background = np.zeros_like(gts)

    specs = [("unet", "unet_best.pt"), ("deeplabv3plus", "deeplabv3plus_best.pt"),
             ("segformer", "segformer_best.pt"), ("maskrcnn", "maskrcnn_best.pt")]
    result = {"valTiles": len(val_ids), "device": DEVICE, "models": {}}
    preds = {}
    for name, ckpt in specs:
        t0 = time.time()
        model = load_maskrcnn() if name == "maskrcnn" else build_model(name, encoder_weights=None)
        model.load_state_dict(torch.load(CKPT / ckpt, map_location="cpu"), strict=True)
        model.to(DEVICE).eval()
        bs = 1 if name == "maskrcnn" else 4
        met = SegmentationMetrics()
        # what the demo app did before the fix: ImageNet normalisation on top of /255
        met_norm = SegmentationMetrics() if name == "unet" else None
        store = []
        for i in range(0, len(val_ids), bs):
            batch = torch.stack([read_image(s) for s in val_ids[i:i + bs]])
            p = predict(name, model, batch)
            store.append(p)
            met.update(torch.from_numpy(p), torch.from_numpy(gts[i:i + bs]))
            if met_norm is not None:
                q = predict(name, model, (batch - IMAGENET_MEAN) / IMAGENET_STD)
                met_norm.update(torch.from_numpy(q), torch.from_numpy(gts[i:i + bs]))
        preds[name] = np.concatenate(store)
        entry = summarise(met)
        entry["params"] = count_params(model)
        csv = pd.read_csv(ROOT / "outputs" / "metrics" / f"{name}_metrics.csv")
        row = csv[csv["class"] == "mean"].iloc[0]
        entry["csv"] = {"mIoU": float(row["iou"]), "mF1": float(row["f1"])}
        if met_norm is not None:
            result["imagenetNormalisedUnet_mIoU"] = summarise(met_norm)["mIoU"]
        result["models"][name] = entry
        print(f"{name:14s} mIoU {entry['mIoU']:.4f} (csv {entry['csv']['mIoU']:.4f}) "
              f"mF1 {entry['mF1']:.4f} | {time.time() - t0:.0f}s", flush=True)
        del model
        torch.cuda.empty_cache()

    floor = SegmentationMetrics()
    floor.update(torch.from_numpy(all_background), torch.from_numpy(gts))
    result["allBackgroundPixelAccuracy"] = summarise(floor)["pixelAccuracy"]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(result, indent=1))
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(CACHE, ids=np.array(val_ids), gt=gts, **preds)
    print("norm-app U-Net mIoU:", result.get("imagenetNormalisedUnet_mIoU"),
          "| all-background accuracy:", result["allBackgroundPixelAccuracy"])


if __name__ == "__main__":
    main()
