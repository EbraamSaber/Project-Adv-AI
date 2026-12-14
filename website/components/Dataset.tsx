'use client';

import { useState } from 'react';
import { CLASSES, EVENTS, dataset, int, tileUrl, tileNumber, tiles } from '@/lib/data';
import { Compare } from './Compare';
import { Counter, Legend, Reveal, SectionHead } from './ui';

const SLIDERS = ['santa-rosa-wildfire_00000084', 'palu-tsunami_00000182', 'hurricane-matthew_00000089'];
const COMP_COLOURS = [...CLASSES.map((c) => c.color), 'var(--c-unclassified)'];
const COMP_NAMES = [...CLASSES.map((c) => c.label), 'Un-classified'];

export function Dataset() {
  const [event, setEvent] = useState('palu-tsunami');
  const current = dataset.events.find((e) => e.id === event)!;
  const tile = tiles[current.tile];
  const b = dataset.buildings_per_class;
  const buildingRows = [
    ['No damage', b['no-damage'], CLASSES[0].color], ['Minor', b['minor-damage'], CLASSES[1].color],
    ['Major', b['major-damage'], CLASSES[2].color], ['Destroyed', b.destroyed, CLASSES[3].color],
    ['Un-classified', b['un-classified'], 'var(--c-unclassified)'],
  ] as const;
  const maxBuildings = Math.max(...buildingRows.map((r) => r[1]));

  return (
    <section id="dataset" className="section bg-white">
      <div className="shell">
        <SectionHead eyebrow="The dataset" title="xBD: before-and-after imagery with graded buildings">
          xBD is the dataset behind the xView2 challenge: paired satellite tiles from before and after real disasters, with every annotated building outlined and, after the event, graded for damage.
        </SectionHead>

        <div className="grid gap-4 lg:grid-cols-2">
          <Reveal className="card p-7 md:p-9">
            <p className="eyebrow text-ink-soft">Full xBD release · Gupta et al., 2019</p>
            <dl className="mt-6 grid grid-cols-3 gap-4">
              {[[6, '', 'disaster types'], [850736, '', 'building annotations'], [45361, '', 'km² of imagery']].map(([v, s, l]) => (
                <div key={String(l)}>
                  <dd className="font-display text-2xl font-extrabold md:text-4xl"><Counter value={v as number} suffix={s as string} /></dd>
                  <dt className="mt-1 text-xs text-ink-soft md:text-sm">{l}</dt>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal delay={0.1} className="on-dark rounded-[18px] bg-navy p-7 text-paper md:p-9">
            <p className="eyebrow text-sage">Subset used in this project · xBD train set</p>
            <dl className="mt-6 grid grid-cols-3 gap-4">
              {[[dataset.n_image_pairs, 'image pairs (1024²)'], [dataset.n_disasters, 'disaster events'], [dataset.buildings_total, 'building polygons']].map(([v, l]) => (
                <div key={String(l)}>
                  <dd className="font-display text-2xl font-extrabold text-sand md:text-4xl"><Counter value={v as number} /></dd>
                  <dt className="mt-1 text-xs text-paper/70 md:text-sm">{l}</dt>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        <h3 className="mt-20 mb-2 text-2xl font-extrabold">Before and after</h3>
        <p className="mb-9 text-ink-soft">Drag across each tile. All three are real xBD pairs.</p>
        <div className="grid gap-8 md:grid-cols-3">
          {SLIDERS.map((id, i) => (
            <Reveal key={id} delay={i * 0.08}>
              <Compare id={id} label={`${EVENTS[tiles[id].event].name}, tile ${tileNumber(id)}`} />
              <p className="mt-4 font-semibold">{EVENTS[tiles[id].event].name}</p>
              <p className="text-sm text-ink-soft">{EVENTS[tiles[id].event].place} · tile {tileNumber(id)}</p>
            </Reveal>
          ))}
        </div>

        <h3 className="mt-20 mb-6 text-2xl font-extrabold">Ten events, six kinds of disaster</h3>
        <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Choose a disaster event">
          {dataset.events.map((e) => (
            <button key={e.id} type="button" className="chip" aria-pressed={event === e.id} onClick={() => setEvent(e.id)}>{EVENTS[e.id].name}</button>
          ))}
        </div>
        <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <Compare key={current.tile} id={current.tile} label={`${EVENTS[event].name}, annotated`} overlay />
            <Legend unclassified className="mt-5" />
            <p className="mt-2 text-xs text-ink-soft">The “after” side carries the ground-truth building annotations. Tile {tileNumber(tile.id)}, {tile.split} split.</p>
          </div>
          <div>
            <p className="eyebrow text-teal-deep">{EVENTS[event].type} · {EVENTS[event].place}</p>
            <p className="mt-3 font-display text-4xl font-extrabold num">{int(current.pairs)}</p>
            <p className="text-sm text-ink-soft">image pairs ({int(current.train)} training, {int(current.val)} validation)</p>
            <p className="mt-8 mb-3 text-sm font-semibold">How this event’s buildings are graded</p>
            <ul className="space-y-3">
              {current.composition.map((v, i) => (
                <li key={COMP_NAMES[i]} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-3 text-sm">
                  <span>{COMP_NAMES[i]}</span>
                  <span className="h-2.5 rounded-full bg-navy/6"><span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${v}%`, background: COMP_COLOURS[i] }} /></span>
                  <span className="num text-right text-ink-soft">{v.toFixed(1)}%</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-20 grid gap-4 lg:grid-cols-2">
          <Reveal className="card p-7 md:p-9">
            <h3 className="text-xl font-extrabold">Damaged buildings are the minority</h3>
            <p className="mt-1 mb-6 text-sm text-ink-soft">Building polygons per grade, post-disaster labels</p>
            <ul className="space-y-3">
              {buildingRows.map(([name, v, color]) => (
                <li key={name} className="grid grid-cols-[7rem_1fr_4.5rem] items-center gap-3 text-sm">
                  <span>{name}</span>
                  <span className="h-2.5 rounded-full bg-navy/6"><span className="block h-full rounded-full" style={{ width: `${(v / maxBuildings) * 100}%`, background: color }} /></span>
                  <span className="num text-right text-ink-soft">{int(v)}</span>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.1} className="card p-7 md:p-9">
            <h3 className="text-xl font-extrabold">Pixels are even more imbalanced</h3>
            <p className="mt-1 mb-6 text-sm text-ink-soft">Share of all pixels in the {int(dataset.n_image_pairs)} post-disaster tiles</p>
            <p className="font-display text-6xl font-extrabold text-teal-deep"><Counter value={dataset.pixel_pct_per_class.background} decimals={1} suffix="%" /></p>
            <p className="mb-6 text-sm text-ink-soft">is background</p>
            <dl className="grid grid-cols-4 gap-3">
              {CLASSES.map((c) => (
                <div key={c.key}>
                  <dt className="flex items-center gap-1.5 text-xs text-ink-soft"><span className="size-2.5 rounded-[3px]" style={{ background: c.color }} />{c.label}</dt>
                  <dd className="num mt-1 font-bold">{dataset.pixel_pct_per_class[c.key].toFixed(2)}%</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-sm text-ink-soft">{int(dataset.images_without_buildings)} tiles contain no buildings at all; the median tile has {dataset.buildings_per_image_median}, the densest {int(dataset.buildings_per_image_max)}.</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
