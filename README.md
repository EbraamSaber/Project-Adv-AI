# xBD Building Damage Assessment — notebooks, website and local demo

What lives in this folder.

| folder / file | what it is | needs |
| --- | --- | --- |
| `notebooks/` | EDA, preprocessing, training and evaluation. | torch, scikit-learn, GPU |.
| `app/` | A local demo that runs the trained U-Net on one tile you upload. | torch + the checkpoint |.
| `website/` | The project website (Next.js, static export). Not deployed yet. | Node 20+ |.
| `presentations/` | The project slide deck and the script that builds it. | Node; PowerPoint to embed fonts |.

## Setup

The model weights are stored with [Git LFS](https://git-lfs.com). Install it before cloning,
or the files in `outputs/checkpoints/` will be small text pointers that torch cannot load.

```
git lfs install
git clone https://github.com/EbraamSaber/Project-Adv-AI.git
cd Project-Adv-AI
python -m venv .venv
.venv\Scripts\activate          # Windows; on Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```

**Dataset.** The xBD images and labels are not in this repository (size and licence). Download
the xBD training set from [xView2](https://xview2.org) and extract it. The code looks for the
folder holding `images/`, `labels/` and `targets/` at `C:\xbd\train`; to use another place,
set `XBD_DATA_ROOT` to it. The demo app needs only the checkpoint, not the dataset.

## Run it in this order

1. **Run the notebooks** from `01` to `05`. Notebook `02` writes the train/val split that
   `03`–`05` read. See Reproducibility below before you start.

2. **Run the local demo** (optional, uses the GPU if there is one):

   ```
   uvicorn app.main:app --reload
   ```

   Then open <http://127.0.0.1:8000>. If torch or the checkpoint is missing the page
   says exactly what is missing instead of throwing an error.

3. **Run the website** (details in `website/README.md`):

   ```
   cd website.
   npm install.
   npm run build.
   npm run preview.
   ```

   Then open <http://localhost:3000>. With step 2 also running, its demo section uses the model.

## Models and results

Validation split of 420 tiles. `mIoU` and `mF1` are means over the four damage classes.

| model | notebook | mIoU | mF1 |
| --- | --- | --- | --- |
| SegFormer | `04_DeepLab.ipynb` | 0.2625 | 0.4056 |
| U-Net | `03_UNet.ipynb` | 0.2470 | 0.3764 |
| DeepLabV3+ | `04_DeepLab.ipynb` | 0.1975 | 0.3133 |
| Mask R-CNN | `05_MaskRCNN.ipynb` | 0.1084 | 0.1887 |
| KNN (per-pixel, RGB only) | `05_MaskRCNN.ipynb` | 0.0222 | 0.0410 |

The models had different training budgets (U-Net 8 epochs, DeepLabV3+ and SegFormer 3,
Mask R-CNN 1), so this compares these runs, not the architectures.

The KNN baseline is there to show what the task is **not**. It classifies each pixel from
its RGB values alone and scores mIoU `0.0222`, because it predicts background almost.
everywhere. Pixel colour is not enough, to tell damage classes apart. That score comes from
sampled pixels (trained on 100 images, scored on 50 validation images), not from the full
validation set.

## Reproducibility

Notebooks `02`–`05` start with a seed cell (`SEED = 42`, deterministic cuDNN). **Run it
first.** Without it, a re-run of the training notebooks gives different numbers.
`01_EDA.ipynb` has no seed cell.

The train/val split does not, depend on that cell: `split_ids` in `src/preprocessing.py`
has its own `seed=42`. The split can still change if the set of images changes.

## Checkpoints

Training saves to `outputs/checkpoints/<model>_best.pt`:

- **U-Net, DeepLabV3+, SegFormer:** saved each time validation, mIoU improves.
- **Mask R-CNN:** saved after each epoch. If the save fails, for example because the file,
  is locked, it goes to a timestamped file, `maskrcnn_<time>.pt`.

The last cells of notebooks `03` and `04` can also save extra `.pth` copies of the model in
memory to `notebooks/outputs/`. The demo looks for `outputs/checkpoints/unet_best.pt` first.

## What is where

```
app/main.py         FastAPI routes: /, /api/health, /api/predict.
app/model.py        checkpoint loading, inference, colour mask, class shares.
app/static/         the demo's own CSS, JS and fonts.
website/components/ one file per website section.
website/scripts/    evaluate.py and export_assets.py generate, the site's numbers and images.
```

## The one number that matters

`mIoU` and `mF1` on the site are the mean over the **four damage classes**; background is
scored in its own, column and never enters the mean. Check it yourself on any row:
U-Net is `(0.4320 + 0.0802 + 0.1544 + 0.3213) / 4 = 0.2470`.

## Known limitations

- There is no separate test set: the best epoch is chosen and reported on the same 420 tiles.
- Class weights come from pixel counts over all images, validation included.
- Mask R-CNN keeps torchvision's limit of 100 detections per image and applies no score,
  threshold beyond the default 0.05; overlapping lower-score masks are painted over higher ones.

## Data licence

xBD imagery, and the tiles and figures derived from it here, are under
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): non-commercial use
with attribution.


Development Team
Ebraam Saber
Peter Peshoy
David Farid
Aml Abdelrhman
Habiba Yasser
Razan Elkhateeb