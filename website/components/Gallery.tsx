'use client';

import { useEffect, useRef, useState } from 'react';
import { EVENTS, MODELS, evaluation, gallery, tileNumber, tileUrl, type GalleryItem } from '@/lib/data';
import { Legend, Reveal, SectionHead } from './ui';

const GROUPS = [['all', 'All'], ['strongest', 'Strongest'], ['typical', 'Typical'], ['weakest', 'Weakest']] as const;
const LAYERS = [['photo', 'Photo only'], ['gt', 'Ground truth'], ...MODELS.map((m) => [m.id, m.name] as const)];
const score = (v: number | null) => (v === null ? '–' : v.toFixed(2));

function Viewer({ items, index, setIndex, close }: { items: GalleryItem[]; index: number; setIndex: (i: number) => void; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [layer, setLayer] = useState('gt');
  const [phase, setPhase] = useState<'pre' | 'post'>('post');
  const [opacity, setOpacity] = useState(70);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  const item = items[index];

  useEffect(() => { ref.current?.showModal(); }, []);
  const go = (d: number) => { setIndex((index + d + items.length) % items.length); setZoom(false); };
  const track = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!e.clientX && !e.clientY) return setOrigin('50% 50%'); // keyboard activation
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  };

  return (
    <dialog
      ref={ref} onClose={close} aria-label="Tile viewer" className="on-dark"
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).tagName === 'INPUT') return;
        if (e.key === 'ArrowRight') go(1);
        if (e.key === 'ArrowLeft') go(-1);
      }}
    >
      <div className="grid gap-6 p-4 md:p-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <button
          type="button" onClick={(e) => { track(e); setZoom(!zoom); }} onPointerMove={(e) => zoom && track(e)}
          aria-label={zoom ? 'Zoom out' : 'Zoom in'}
          className={`relative mx-auto aspect-square w-full max-w-[calc(94vh-3rem)] self-start overflow-hidden rounded-xl bg-slate ${zoom ? 'cursor-zoom-out touch-none' : 'cursor-zoom-in'}`}
        >
          <span className="absolute inset-0 transition-transform duration-300" style={{ transform: zoom ? 'scale(2.6)' : 'none', transformOrigin: origin }}>
            <img src={tileUrl(item.id, phase)} alt={`${EVENTS[item.event].name}, tile ${tileNumber(item.id)}, ${phase === 'pre' ? 'before' : 'after'} the event`} className="absolute inset-0 size-full" />
            {layer !== 'photo' && <img src={tileUrl(item.id, layer)} alt={`${layer === 'gt' ? 'Ground-truth' : 'Predicted'} damage mask`} className="absolute inset-0 size-full" style={{ opacity: opacity / 100 }} />}
          </span>
        </button>

        <div className="flex flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold">{EVENTS[item.event].name}</h3>
              <p className="text-xs text-paper/60">Validation tile {tileNumber(item.id)} · {item.group} example</p>
            </div>
            <button type="button" className="chip" onClick={() => ref.current?.close()} autoFocus>Close</button>
          </div>
          <div role="group" aria-label="Imagery date" className="flex gap-2">
            <button type="button" className="chip" aria-pressed={phase === 'pre'} onClick={() => { setPhase('pre'); setLayer('photo'); }}>Before</button>
            <button type="button" className="chip" aria-pressed={phase === 'post'} onClick={() => setPhase('post')}>After</button>
          </div>
          <div role="group" aria-label="Overlay" className="flex flex-wrap gap-2">
            {LAYERS.map(([id, label]) => (
              <button key={id} type="button" className="chip" aria-pressed={layer === id} onClick={() => { setLayer(id); if (id !== 'photo') setPhase('post'); }}>{label}</button>
            ))}
          </div>
          <label className="text-xs text-paper/70">
            Overlay opacity {opacity}%
            <input type="range" min={0} max={100} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="mt-2 w-full" />
          </label>
          <Legend unclassified={layer === 'gt'} />
          <div>
            <p className="mb-2 text-xs font-semibold text-paper/70">Damage-class IoU on this tile</p>
            <dl className="grid grid-cols-2 gap-2">
              {MODELS.map((m) => (
                <div key={m.id} className={`rounded-lg px-3 py-2 ${layer === m.id ? 'bg-paper text-navy' : 'bg-paper/8'}`}>
                  <dt className="text-[0.7rem] opacity-70">{m.name}</dt>
                  <dd className="num font-bold">{score(item.scores[m.id])}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="mt-auto flex items-center justify-between gap-2">
            <button type="button" className="chip" onClick={() => go(-1)}>← Previous</button>
            <span className="num text-xs text-paper/60">{index + 1} / {items.length}</span>
            <button type="button" className="chip" onClick={() => go(1)}>Next →</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

export function Gallery() {
  const [group, setGroup] = useState<(typeof GROUPS)[number][0]>('all');
  const [open, setOpen] = useState<number | null>(null);
  const items = gallery.items.filter((i) => group === 'all' || i.group === group);

  return (
    <section id="gallery" className="section on-dark bg-slate text-paper">
      <div className="shell">
        <SectionHead dark eyebrow="Image gallery" title="Real tiles, real predictions, including the misses">
          {gallery.items.length} of the {evaluation.valTiles} validation tiles, with overlays from all four trained checkpoints. Open one to compare models, zoom in and switch between before and after.
        </SectionHead>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Filter examples" className="flex flex-wrap gap-2">
            {GROUPS.map(([id, label]) => (
              <button key={id} type="button" className="chip" aria-pressed={group === id} onClick={() => setGroup(id)}>{label}</button>
            ))}
          </div>
          <Legend />
        </div>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <li key={item.id}>
              <Reveal delay={(i % 3) * 0.08}>
                <button type="button" onClick={() => setOpen(i)} className="group block w-full cursor-zoom-in text-left">
                  <span className="relative block aspect-square overflow-hidden rounded-xl bg-navy">
                    <img src={tileUrl(item.id, 'post_sm')} alt={`${EVENTS[item.event].name} after the event`} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    <img src={tileUrl(item.id, 'segformer')} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-0 transition-[opacity,transform] duration-500 group-hover:scale-105 group-hover:opacity-75 group-focus-visible:opacity-75" />
                    <span className="eyebrow absolute top-3 left-3 rounded-full bg-navy/85 px-3 py-1">{item.group}</span>
                    <span className="absolute right-3 bottom-3 rounded-full bg-navy/85 px-3 py-1 text-[0.7rem] font-medium opacity-0 transition-opacity group-hover:opacity-100">SegFormer prediction</span>
                  </span>
                  <span className="mt-3 flex items-baseline justify-between gap-3">
                    <span className="font-semibold">{EVENTS[item.event].name} <span className="font-normal text-paper/55">· {tileNumber(item.id)}</span></span>
                    <span className="num shrink-0 text-sm text-paper/70">IoU {score(item.scores.segformer)}</span>
                  </span>
                </button>
              </Reveal>
            </li>
          ))}
        </ul>
        <p className="mt-8 max-w-3xl text-xs leading-relaxed text-paper/55">
          Selection rule: validation tiles with at least 3% building pixels and no large no-data border ({gallery.eligible} qualify), ranked by SegFormer’s mean IoU over the damage classes present. “Strongest”, “Typical” and “Weakest” are the top, middle and bottom of that ranking, one tile per disaster within each group.
        </p>
        <figure className="mt-12 grid gap-5 rounded-2xl border border-paper/12 p-5 md:grid-cols-[1fr_1.4fr] md:items-center">
          <figcaption>
            <h3 className="text-lg font-extrabold">From the training notebook</h3>
            <p className="mt-2 text-sm leading-relaxed text-paper/70">The original qualitative figure saved by the U-Net notebook: post-disaster tile, ground truth and prediction. Shown as produced, with the notebook’s own colours.</p>
            <a href="/research/figures/unet-examples.webp" target="_blank" rel="noreferrer" className="btn btn-ghost mt-4">Open full figure</a>
          </figcaption>
          <img src="/research/figures/unet-examples.webp" width={1462} height={1944} alt="Notebook figure comparing post-disaster tiles, ground truth and U-Net predictions" loading="lazy" className="h-auto max-h-[28rem] w-full rounded-lg bg-white object-contain" />
        </figure>
      </div>
      {open !== null && <Viewer items={items} index={open} setIndex={setOpen} close={() => setOpen(null)} />}
    </section>
  );
}
