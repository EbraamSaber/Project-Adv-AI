'use client';

import { useState } from 'react';
import { dataset, int, tileUrl } from '@/lib/data';
import { Legend, Reveal, SectionHead } from './ui';

const TILE = 'palu-tsunami_00000118';
const STEPS = [
  { title: 'Pre-disaster imagery', layers: ['pre'], tag: 'Reference only', body: 'The tile before the event shows what stood there. In this implementation it is used to inspect the data and to compare by eye. The models do not receive it.' },
  { title: 'Post-disaster imagery', layers: ['post'], tag: 'Model input', body: 'The tile after the event is resized from 1024 to 512 pixels and scaled to the 0–1 range. This is the only input every model sees.' },
  { title: 'Building segmentation', layers: ['post', 'buildings'], tag: 'Inside one network', body: 'The network separates building pixels from background. There is no separate localisation model: this happens in the same forward pass as grading.' },
  { title: 'Damage classification', layers: ['post', 'gt'], tag: 'Same forward pass', body: 'Each building pixel is assigned one of four grades. Training labels are rasterised from the xBD polygon annotations; un-classified buildings are ignored.' },
  { title: 'Model predictions', layers: ['post', 'prediction'], tag: 'Model output', body: 'The result is a five-class map at 512 × 512. Mask R-CNN instead proposes individual buildings, whose masks are merged into the same kind of map.' },
  { title: 'Assessment results', layers: ['post', 'prediction'], tag: 'Evaluation', body: 'Predictions on 420 held-back tiles are compared pixel by pixel with the annotations, giving per-class IoU, F1, precision and recall.' },
];

export function Pipeline({ predictionTile }: { predictionTile: string }) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const id = s.layers.includes('prediction') ? predictionTile : TILE;

  return (
    <section id="method" className="section on-dark bg-navy text-paper">
      <div className="shell">
        <SectionHead dark eyebrow="How the system works" title="One tile in, one damage map out">
          Select a stage to follow the pipeline as it is actually implemented in this project.
        </SectionHead>

        <ol className="relative grid gap-2 md:grid-cols-6 md:gap-0">
          <svg aria-hidden className="absolute top-5 left-[8%] hidden h-1 w-[84%] md:block" preserveAspectRatio="none" viewBox="0 0 100 2">
            <line x1="0" y1="1" x2="100" y2="1" stroke="#4B9B91" strokeWidth="2" vectorEffect="non-scaling-stroke" className="dash" />
          </svg>
          {STEPS.map((item, i) => (
            <li key={item.title} className="relative">
              <button type="button" onClick={() => setStep(i)} aria-pressed={step === i} className="group flex w-full cursor-pointer items-center gap-4 text-left md:flex-col md:gap-3 md:text-center">
                <span className={`num grid size-11 shrink-0 place-items-center rounded-full border text-sm font-bold transition-colors ${step === i ? 'border-orange bg-orange text-navy' : 'border-teal bg-navy group-hover:bg-slate'}`}>{i + 1}</span>
                <span className={`max-w-36 text-sm font-semibold ${step === i ? 'text-paper' : 'text-paper/60 group-hover:text-paper'}`}>{item.title}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="mt-12 grid items-center gap-10 rounded-3xl bg-slate p-6 md:p-10 lg:grid-cols-[minmax(0,26rem)_1fr]">
          <div className="frame">
            <div className="relative aspect-square overflow-hidden rounded-xl bg-navy">
              <img src={tileUrl(id, s.layers[0] === 'pre' ? 'pre' : 'post')} alt={`Stage ${step + 1}: ${s.title}`} loading="lazy" className="absolute inset-0 size-full object-cover" />
              {s.layers[1] === 'buildings' && (
                <div aria-hidden className="absolute inset-0 bg-sand/80" style={{ maskImage: `url(${tileUrl(TILE, 'gt')})`, maskSize: 'cover', WebkitMaskImage: `url(${tileUrl(TILE, 'gt')})`, WebkitMaskSize: 'cover' }} />
              )}
              {s.layers[1] === 'gt' && <img src={tileUrl(TILE, 'gt')} alt="" className="absolute inset-0 size-full opacity-75" />}
              {s.layers[1] === 'prediction' && <img src={tileUrl(predictionTile, 'segformer')} alt="" className="absolute inset-0 size-full opacity-75" />}
            </div>
          </div>
          <div>
            <p className="eyebrow text-orange">Stage {step + 1} · {s.tag}</p>
            <h3 className="mt-3 text-2xl font-extrabold md:text-3xl">{s.title}</h3>
            <p className="mt-4 max-w-xl leading-relaxed text-paper/80">{s.body}</p>
            {step >= 3 && <Legend className="mt-6" />}
            <p className="mt-6 text-xs text-paper/55">
              {s.layers.includes('prediction') ? 'Overlay: actual SegFormer prediction on a validation tile.' : s.layers[1] ? 'Overlay: ground-truth annotation, shown to illustrate the target of this stage.' : 'Palu tsunami, xBD tile 118.'}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {[
            ['Split', `${int(dataset.train)} training and ${int(dataset.val)} validation tiles. 15% of each disaster event is held back, with a fixed seed.`],
            ['Augmentation', 'Random horizontal and vertical flips and 90° rotations for the three semantic models.'],
            ['Imbalance', 'Cross-entropy with inverse square-root class weights, plus Dice loss, so rare grades count for more.'],
          ].map(([t, b], i) => (
            <Reveal key={t} delay={i * 0.08} className="rounded-2xl border border-paper/12 p-6">
              <h4 className="font-bold text-sand">{t}</h4>
              <p className="mt-2 text-sm leading-relaxed text-paper/70">{b}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-6 grid items-center gap-6 rounded-2xl border border-paper/12 p-6 md:grid-cols-[1fr_2fr]">
          <div>
            <h4 className="font-bold text-sand">Label check</h4>
            <p className="mt-2 text-sm leading-relaxed text-paper/70">On a sample tile, masks built from the JSON polygons agree with the official xBD target on 99.99% of pixels.</p>
          </div>
          <img src="/research/figures/mask-validation.png" width={1286} height={451} alt="Notebook figure: post-disaster tile, official xBD target and the mask built by this project" loading="lazy" className="h-auto w-full rounded-lg bg-white" />
        </Reveal>
      </div>
    </section>
  );
}
