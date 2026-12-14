"""Torch Dataset for xBD building-damage segmentation."""
from __future__ import annotations

from pathlib import Path

import numpy as np
import torch
from PIL import Image
from torch.utils.data import DataLoader, Dataset

from src.preprocessing import build_mask, load_image

MASK_DIR = Path(__file__).resolve().parent.parent / "outputs" / "masks"

try:
    _BILINEAR = Image.Resampling.BILINEAR
    _NEAREST = Image.Resampling.NEAREST
except AttributeError:
    _BILINEAR = Image.BILINEAR
    _NEAREST = Image.NEAREST


class XBDDataset(Dataset):
    """Returns (image[3,S,S] float32 in [0,1], mask[S,S] int64, id)."""

    def __init__(self, ids, size=512, augment=False, phase="post", mask_dir=MASK_DIR):
        self.ids = list(ids)
        self.size = size
        self.augment = augment
        self.phase = phase
        self.mask_dir = Path(mask_dir)

    def __len__(self):
        return len(self.ids)

    def _mask(self, sid):
        cached = self.mask_dir / f"{sid}_mask.png"
        if cached.exists():
            mask = np.array(Image.open(cached).convert("L"), dtype=np.uint8)
        else:
            # label polygons are in the native 1024x1024 frame: draw there, resize below
            mask = build_mask(sid)
        if mask.shape != (self.size, self.size):
            mask = np.array(
                Image.fromarray(mask).resize((self.size, self.size), _NEAREST)
            )
        return mask

    def __getitem__(self, idx):
        sid = self.ids[idx]
        img = load_image(sid, self.phase)
        img = np.array(Image.fromarray(img).resize((self.size, self.size), _BILINEAR))
        mask = self._mask(sid)

        if self.augment:
            if np.random.rand() < 0.5:
                img, mask = img[:, ::-1], mask[:, ::-1]
            if np.random.rand() < 0.5:
                img, mask = img[::-1], mask[::-1]
            k = int(np.random.randint(4))
            if k:
                img, mask = np.rot90(img, k), np.rot90(mask, k)

        img = np.ascontiguousarray(img.transpose(2, 0, 1)).astype(np.float32) / 255.0
        return (
            torch.from_numpy(img),
            torch.from_numpy(np.ascontiguousarray(mask)).long(),
            sid,
        )


def make_loaders(train_ids, val_ids, size=512, batch_size=8, workers=0, augment=True):
    train_ds = XBDDataset(train_ids, size=size, augment=augment)
    val_ds = XBDDataset(val_ids, size=size, augment=False)
    train_dl = DataLoader(train_ds, batch_size=batch_size, shuffle=True,
                          num_workers=workers, drop_last=True)
    val_dl = DataLoader(val_ds, batch_size=batch_size, shuffle=False,
                        num_workers=workers)
    return train_dl, val_dl