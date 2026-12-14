# website/ — the project site

Next.js, TypeScript, Tailwind CSS and Motion, exported as static files. No server code.

## Run

```
npm install
npm run dev          # development, http://localhost:3000
npm run build        # production build into out/
npm run preview      # serve out/ on http://localhost:3000
npm run typecheck
```

The demo section talks to the FastAPI app in `../app`. Start it from the project root:

```
pip install fastapi uvicorn python-multipart pillow
uvicorn app.main:app
```

## Where the numbers and images come from

Nothing is typed in by hand except the text, the full-release xBD figures and the training
settings in `lib/data.ts`. To regenerate after retraining (project Python environment, from
the project root):

```
python website/scripts/evaluate.py        # re-runs the 4 checkpoints on the validation split
python website/scripts/export_assets.py   # writes data/*.json and public/research/
```

`evaluate.py` takes a while, mostly Mask R-CNN. The text in the findings and limitations
is prose: re-read it if the results change. The tiles used as dataset examples are listed at
the top of `export_assets.py`.

## Deploying later (not done yet)

On Vercel, import the repository and set **Root Directory** to `website`. The framework is
detected as Next.js; no environment variables are needed. The hosted site shows the demo
section as "available only when run locally", because torch and the checkpoint are not
deployed.

Before publishing, note that the imagery is from xBD (CC BY-NC-SA 4.0): non-commercial use,
with attribution, which the page footer carries.
