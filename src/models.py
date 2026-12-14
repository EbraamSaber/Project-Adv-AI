"""Model factory for the xBD damage project (same interface for all models)."""
from __future__ import annotations

import segmentation_models_pytorch as smp

NUM_CLASSES = 5
ENCODER = "resnet34"


def build_model(name, encoder=ENCODER, encoder_weights="imagenet"):
    """name: unet | deeplabv3plus | segformer"""
    name = name.lower()
    if name == "unet":
        return smp.Unet(encoder_name=encoder, encoder_weights=encoder_weights,
                        in_channels=3, classes=NUM_CLASSES)
    if name in ("deeplab", "deeplabv3plus"):
        return smp.DeepLabV3Plus(encoder_name=encoder, encoder_weights=encoder_weights,
                                 in_channels=3, classes=NUM_CLASSES)
    if name == "segformer":
        return smp.Segformer(encoder_name="mit_b0", encoder_weights=encoder_weights,
                             in_channels=3, classes=NUM_CLASSES)
    raise ValueError(f"unknown model: {name}")


def count_params(model):
    return sum(p.numel() for p in model.parameters() if p.requires_grad)
