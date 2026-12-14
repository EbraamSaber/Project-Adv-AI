"""Metrics for building-damage segmentation (un-classified is ignored)."""
from __future__ import annotations

import numpy as np
import pandas as pd
import torch

CLASSES = ["background", "no-damage", "minor", "major", "destroyed"]
IGNORE_ID = 255


class SegmentationMetrics:
    """Accumulates a confusion matrix over batches."""

    def __init__(self, num_classes=5, ignore_index=IGNORE_ID):
        self.num_classes = num_classes
        self.ignore_index = ignore_index
        self.mat = np.zeros((num_classes, num_classes), dtype=np.int64)

    @torch.no_grad()
    def update(self, logits, target):
        pred = logits.argmax(1) if logits.ndim == 4 else logits
        pred = pred.detach().cpu().numpy().ravel()
        tgt = target.detach().cpu().numpy().ravel()
        keep = (tgt >= 0) & (tgt < self.num_classes)
        idx = tgt[keep] * self.num_classes + pred[keep]
        self.mat += np.bincount(idx, minlength=self.num_classes ** 2).reshape(
            self.num_classes, self.num_classes
        )

    def compute(self, include_background=False):
        tp = np.diag(self.mat).astype(float)
        fp = self.mat.sum(0) - tp
        fn = self.mat.sum(1) - tp
        iou = tp / np.maximum(tp + fp + fn, 1)
        f1 = 2 * tp / np.maximum(2 * tp + fp + fn, 1)
        rec = tp / np.maximum(self.mat.sum(1), 1)

        df = pd.DataFrame({
            "class": CLASSES[: self.num_classes],
            "iou": iou.round(4),
            "f1": f1.round(4),
            "recall": rec.round(4),
            "support": self.mat.sum(1),
        })
        sl = slice(0, self.num_classes) if include_background else slice(1, self.num_classes)
        df.loc[len(df)] = [
            "mean",
            round(float(iou[sl].mean()), 4),
            round(float(f1[sl].mean()), 4),
            round(float(rec[sl].mean()), 4),
            int(self.mat.sum()),
        ]
        return df

    def reset(self):
        self.mat[:] = 0


def pixel_accuracy(mat):
    total = mat.sum()
    return float(np.trace(mat) / total) if total else 0.0