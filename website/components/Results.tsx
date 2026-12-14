'use client';

import { motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { CLASSES, MODELS, evaluation, fmt, history, int, pct, type ModelId } from '@/lib/data';
import { Counter, Reveal, SectionHead } from './ui';

// Model series colours (checked for colour-vision deficiency); class colours stay reserved for classes.
const SERIES: Record<ModelId, string> = { segformer: '#00897B', unet: '#4664B5', deeplabv3plus: '#C4701F', maskrcnn: '#94508F' };
const R = evaluation.models;

const OVERALL = [
  ['mIoU', 'Mean IoU'], ['mF1', 'Mean F1'], ['mPrecision', 'Mean precision'], ['mRecall', 'Mean recall'], ['pixelAccuracy', 'Pixel accuracy'],
] as const;
const PER_CLASS = [['iou', 'IoU'], ['f1', 'F1'], ['precision', 'Precision'], ['recall', 'Recall']] as const;

function Panel({ title, note, children }: { title: string; note: ReactNode; children: ReactNode }) {
  return (
    <Reveal className="card min-w-0 p-6 md:p-8">
      <h3 className="text-xl font-extrabold">{title}</h3>
      <p className="mt-1 mb-6 text-sm text-ink-soft">{note}</p>
      {children}
    </Reveal>
  );
}

function Toggle<T extends string>({ options, value, onChange, label }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="mb-6 flex flex-wrap gap-2">
      {options.map(([id, text]) => (
        <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>
      ))}
    </div>
  );
}

function Overall() {
  const [metric, setMetric] = useState<(typeof OVERALL)[number][0]>('mIoU');
  const isAcc = metric === 'pixelAccuracy';
  const floor = evaluation.allBackgroundPixelAccuracy;
  const max = isAcc ? 1 : Math.ceil(Math.max(...MODELS.map((m) => R[m.id][metric])) * 10) / 10;
  const rows = [...MODELS].sort((a, b) => R[b.id][metric] - R[a.id][metric]);
  return (
    <Panel title="Model comparison" note={isAcc ? `Over all five classes. The line marks ${pct(floor, 2)}: the accuracy of predicting background everywhere.` : 'Mean over the four damage classes, background excluded.'}>
      <Toggle label="Metric" options={OVERALL} value={metric} onChange={setMetric} />
      <ul className="space-y-4">
        {rows.map((m) => (
          <motion.li layout="position" key={m.id} className="grid grid-cols-[6.5rem_1fr_4rem] items-center gap-3 text-sm sm:grid-cols-[8rem_1fr_4.5rem]">
            <span className="font-semibold">{m.name}</span>
            <span className="relative h-6 rounded-r bg-navy/5">
              <span className="block h-full rounded-r bg-teal-deep transition-[width] duration-700" style={{ width: `${(R[m.id][metric] / max) * 100}%` }} />
              {isAcc && <span className="absolute -inset-y-1.5 w-0.5 bg-orange" style={{ left: `${floor * 100}%` }} />}
            </span>
            <span className="num text-right font-bold">{isAcc ? pct(R[m.id][metric], 2) : fmt(R[m.id][metric])}</span>
          </motion.li>
        ))}
      </ul>
      <div className="num mt-3 grid grid-cols-[6.5rem_1fr_4rem] gap-3 text-[0.7rem] text-ink-soft sm:grid-cols-[8rem_1fr_4.5rem]">
        <span />
        <span className="flex justify-between"><span>0</span><span>{isAcc ? '100%' : max.toFixed(1)}</span></span>
      </div>
    </Panel>
  );
}

function PerClass() {
  const [metric, setMetric] = useState<(typeof PER_CLASS)[number][0]>('iou');
  const [hover, setHover] = useState<{ m: ModelId; c: number } | null>(null);
  const value = (m: ModelId, c: number) => R[m].classes[c][metric];
  const max = Math.ceil(Math.max(...MODELS.flatMap((m) => CLASSES.map((c) => value(m.id, c.id)))) * 10) / 10;
  const readout = hover
    ? `${MODELS.find((m) => m.id === hover.m)!.name} · ${CLASSES[hover.c - 1].label}: ${fmt(value(hover.m, hover.c))} (${int(R[hover.m].classes[hover.c].support)} ground-truth pixels)`
    : 'Hover or focus a bar for its exact value.';
  return (
    <Panel title="Damage category analysis" note="How each model handles each grade. Minor damage has the lowest IoU for all four.">
      <Toggle label="Per-class metric" options={PER_CLASS} value={metric} onChange={setMetric} />
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
        {MODELS.map((m) => <li key={m.id} className="flex items-center gap-1.5"><span className="size-3 rounded-[3px]" style={{ background: SERIES[m.id] }} />{m.name}</li>)}
      </ul>
      <div className="flex gap-2">
        <div className="num flex h-60 w-7 flex-col justify-between text-[0.65rem] text-ink-soft"><span>{max.toFixed(1)}</span><span>{(max / 2).toFixed(2)}</span><span>0</span></div>
        <div className="grid flex-1 grid-cols-4 gap-3 border-b border-navy/20 sm:gap-6">
          {CLASSES.map((c) => (
            <div key={c.key} className="flex h-60 items-end justify-center gap-0.5">
              {MODELS.map((m) => (
                <button
                  key={m.id} type="button" aria-label={`${m.name}, ${c.label}: ${fmt(value(m.id, c.id))}`}
                  onPointerEnter={() => setHover({ m: m.id, c: c.id })} onPointerLeave={() => setHover(null)} onFocus={() => setHover({ m: m.id, c: c.id })} onBlur={() => setHover(null)}
                  className="flex h-full max-w-6 flex-1 items-end"
                >
                  <span className="block w-full rounded-t transition-[height,opacity] duration-500" style={{ height: `${(value(m.id, c.id) / max) * 100}%`, background: SERIES[m.id], opacity: hover && hover.m !== m.id ? 0.35 : 1 }} />
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="ml-9 grid grid-cols-4 gap-3 pt-2 text-center text-[0.7rem] font-semibold sm:gap-6 sm:text-xs">
        {CLASSES.map((c) => <span key={c.key}>{c.label}</span>)}
      </div>
      <p aria-live="polite" className="num mt-4 min-h-10 text-sm text-ink-soft">{readout}</p>
    </Panel>
  );
}

function Confusion() {
  const [model, setModel] = useState<ModelId>('segformer');
  const [cell, setCell] = useState<[number, number] | null>(null);
  const names = ['Background', ...CLASSES.map((c) => c.label)];
  const short = ['Bg', 'None', 'Minor', 'Major', 'Destr.'];
  const rows = R[model].confusion.map((r) => { const t = r.reduce((a, b) => a + b, 0); return r.map((v) => v / t); });
  return (
    <Panel title="Where the errors go" note="Confusion matrix in %, each row summing to 100. Rows are the annotation, columns the prediction.">
      <Toggle label="Model" options={MODELS.map((m) => [m.id, m.name] as const)} value={model} onChange={(m) => { setModel(m); setCell(null); }} />
      <div className="overflow-x-auto">
        <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-xs">
          <thead>
            <tr>
              <th className="w-[5.5rem] text-left font-medium text-ink-soft">Truth ↓</th>
              {short.map((n, i) => <th key={n} scope="col" title={names[i]} className="pb-1 font-semibold">{n}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={names[i]}>
                <th scope="row" className="text-left font-semibold">{names[i]}</th>
                {r.map((v, j) => (
                  <td
                    key={j} tabIndex={0} onPointerEnter={() => setCell([i, j])} onFocus={() => setCell([i, j])}
                    className={`num h-11 rounded-md ${v > 0.45 ? 'text-paper' : 'text-navy'} ${i === j ? 'font-extrabold' : ''}`}
                    style={{ background: `color-mix(in oklab, #17534e ${Math.round(v * 100)}%, #e9efed)` }}
                  >
                    {(v * 100).toFixed(1)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p aria-live="polite" className="num mt-4 min-h-10 text-sm text-ink-soft">
        {cell ? `${(rows[cell[0]][cell[1]] * 100).toFixed(1)}% of “${names[cell[0]]}” pixels were predicted as “${names[cell[1]]}” (${int(R[model].confusion[cell[0]][cell[1]])} pixels).` : 'Hover or focus a cell for the pixel count.'}
      </p>
    </Panel>
  );
}

function Curves() {
  const [metric, setMetric] = useState<'mIoU' | 'loss'>('mIoU');
  const [epoch, setEpoch] = useState<number | null>(null);
  const series = MODELS.filter((m) => history[m.id].length > 1);
  const all = series.flatMap((m) => history[m.id].map((e) => e[metric] as number));
  const max = metric === 'mIoU' ? Math.ceil(Math.max(...all) * 10) / 10 : Math.ceil(Math.max(...all) * 5) / 5;
  const W = 560, H = 260, L = 38, B = 26, T = 10;
  const x = (e: number) => L + 6 + ((e - 1) / 7) * (W - L - 24);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  return (
    <Panel title="Training curves" note={metric === 'mIoU' ? 'Validation mIoU after each epoch, from the notebook logs.' : 'Training loss per epoch, from the notebook logs.'}>
      <Toggle label="Curve" options={[['mIoU', 'Validation mIoU'], ['loss', 'Training loss']] as const} value={metric} onChange={setMetric} />
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${metric === 'mIoU' ? 'Validation mIoU' : 'Training loss'} by epoch for U-Net, SegFormer and DeepLabV3+`} onPointerLeave={() => setEpoch(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - 12} y1={y(max * f)} y2={y(max * f)} stroke="#101b2b" strokeOpacity={0.1} />
            <text x={L - 6} y={y(max * f) + 3} textAnchor="end" fontSize="11" fill="#4a5768">{(max * f).toFixed(2)}</text>
          </g>
        ))}
        {[1, 2, 3, 4, 5, 6, 7, 8].map((e) => (
          <g key={e}>
            <text x={x(e)} y={H - 8} textAnchor="middle" fontSize="11" fill="#4a5768">{e}</text>
            <rect x={x(e) - 30} y={T} width={60} height={H - T - B} fill="transparent" onPointerEnter={() => setEpoch(e)} onClick={() => setEpoch(e)} />
          </g>
        ))}
        {epoch && <line x1={x(epoch)} x2={x(epoch)} y1={T} y2={H - B} stroke="#101b2b" strokeOpacity={0.35} pointerEvents="none" />}
        {series.map((m) => (
          <g key={m.id} pointerEvents="none">
            <motion.path key={metric} d={history[m.id].map((e, i) => `${i ? 'L' : 'M'}${x(e.epoch)},${y(e[metric] as number)}`).join('')} fill="none" stroke={SERIES[m.id]} strokeWidth="2" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.1 }} />
            {history[m.id].map((e) => <circle key={e.epoch} cx={x(e.epoch)} cy={y(e[metric] as number)} r={epoch === e.epoch ? 5.5 : 4} fill={SERIES[m.id]} stroke="#fff" strokeWidth="2" />)}
          </g>
        ))}
      </svg>
      <ul className="num mt-3 flex min-h-10 flex-wrap gap-x-5 gap-y-1 text-xs font-medium">
        {series.map((m) => {
          const point = history[m.id].find((e) => e.epoch === epoch);
          return (
            <li key={m.id} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4" style={{ background: SERIES[m.id] }} />{m.name}
              {epoch && <b>{point ? (point[metric] as number).toFixed(4) : '–'}</b>}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-ink-soft">Epoch budgets differ (U-Net 8, the others 3). Mask R-CNN ran one epoch (training loss {history.maskrcnn[0].loss}), so it has no curve.</p>
    </Panel>
  );
}

export function Results() {
  const bestBy = (get: (m: ModelId) => number) => [...MODELS].sort((a, b) => get(b.id) - get(a.id))[0];
  const share = (m: ModelId, truth: number, pred: number) => R[m].confusion[truth][pred] / R[m].confusion[truth].reduce((a, b) => a + b, 0);
  const building = (m: ModelId) => {
    let tp = 0, fn = 0, fp = 0;
    R[m].confusion.forEach((row, i) => row.forEach((v, j) => {
      if (i && j) tp += v; else if (i) fn += v; else if (j) fp += v;
    }));
    return tp / (tp + fn + fp);
  };
  const tiles: [string, (m: ModelId) => number][] = [
    ['Best damage mIoU', (m) => R[m].mIoU],
    ['Best damage mF1', (m) => R[m].mF1],
    ['Best minor-damage IoU', (m) => R[m].classes[2].iou],
    ['Best destroyed IoU', (m) => R[m].classes[4].iou],
  ];
  const findings = [
    ['SegFormer leads on damage mIoU', `${fmt(R.segformer.mIoU)} against U-Net’s ${fmt(R.unet.mIoU)}, with ${(R.segformer.params / 1e6).toFixed(1)} M parameters against ${(R.unet.params / 1e6).toFixed(1)} M. The budgets differ (3 and 8 epochs), so this ranks these runs, not the architectures.`],
    ['Finding buildings is easier than grading them', `Building-versus-background IoU is ${fmt(building('unet'))} for U-Net, about twice its damage mIoU of ${fmt(R.unet.mIoU)}.`],
    ['Minor damage is the weakest grade', `It has the lowest IoU for all four models. SegFormer labels ${pct(share('segformer', 2, 2))} of minor-damage pixels correctly; ${pct(share('segformer', 2, 0))} become background and ${pct(share('segformer', 2, 1))} “no damage”.`],
    ['Pixel accuracy is misleading here', `Predicting only background scores ${pct(evaluation.allBackgroundPixelAccuracy, 2)}, above three of the four trained models. Damage mIoU is the headline metric for that reason.`],
  ];
  return (
    <section id="results" className="section bg-white">
      <div className="shell">
        <SectionHead eyebrow="Results and performance" title="What the experiments show">
          All four checkpoints were re-run on the {evaluation.valTiles} validation tiles. The mean scores reproduce the project’s metric files exactly and per-class values agree to within 0.0001. IoU, F1 and recall are shown as the files report them; precision, accuracy and confusion matrices come from the re-run.
        </SectionHead>
        <dl className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map(([label, get], i) => {
            const m = bestBy(get);
            return (
              <Reveal key={label} delay={i * 0.07} className="rounded-[18px] bg-paper p-6">
                <dt className="text-sm text-ink-soft">{label}</dt>
                <dd className="mt-2 font-display text-4xl font-extrabold"><Counter value={get(m.id)} decimals={4} /></dd>
                <dd className="mt-1 text-sm font-semibold text-teal-deep">{m.name}</dd>
              </Reveal>
            );
          })}
        </dl>
        <div className="grid gap-4 lg:grid-cols-2">
          <Overall />
          <PerClass />
          <Confusion />
          <Curves />
        </div>

        <h3 className="mt-20 mb-8 text-2xl font-extrabold">Key findings</h3>
        <ol className="grid gap-4 md:grid-cols-2">
          {findings.map(([t, b], i) => (
            <li key={t}>
              <Reveal delay={(i % 2) * 0.08} className="h-full rounded-[18px] bg-navy p-7 text-paper">
                <p className="num font-display font-bold text-orange">0{i + 1}</p>
                <h4 className="mt-3 text-lg font-bold">{t}</h4>
                <p className="num mt-2 text-sm leading-relaxed text-paper/75">{b}</p>
              </Reveal>
            </li>
          ))}
        </ol>

        <details className="card mt-4 p-6">
          <summary className="cursor-pointer font-semibold">Full metrics table</summary>
          <div className="mt-4 overflow-x-auto">
            <table className="num w-full min-w-[36rem] text-sm">
              <thead><tr className="border-b border-navy/20 text-right">{['Model / class', 'IoU', 'F1', 'Precision', 'Recall'].map((h) => <th key={h} scope="col" className="py-2 first:text-left">{h}</th>)}</tr></thead>
              {MODELS.map((m) => (
                <tbody key={m.id} className="border-b border-navy/10">
                  <tr><th colSpan={5} scope="rowgroup" className="pt-4 pb-1 text-left font-display">{m.name}</th></tr>
                  {R[m.id].classes.map((c) => <tr key={c.class} className="text-right"><td className="py-1 text-left">{c.class}</td><td>{fmt(c.iou)}</td><td>{fmt(c.f1)}</td><td>{fmt(c.precision)}</td><td>{fmt(c.recall)}</td></tr>)}
                  <tr className="text-right font-bold"><td className="py-1 text-left">mean (4 damage classes)</td><td>{fmt(R[m.id].mIoU)}</td><td>{fmt(R[m.id].mF1)}</td><td>{fmt(R[m.id].mPrecision)}</td><td>{fmt(R[m.id].mRecall)}</td></tr>
                </tbody>
              ))}
            </table>
          </div>
        </details>

        <h3 className="mt-16 mb-4 text-2xl font-extrabold">Limitations</h3>
        <ul className="grid gap-x-10 gap-y-3 text-sm leading-relaxed text-ink-soft md:grid-cols-2">
          {[
            'There is no separate test set: the validation split also selected the best checkpoint, so scores are likely optimistic.',
            'Tiles from every disaster appear in both splits. Performance on an unseen disaster has not been measured.',
            'Training budgets are small and unequal: 8, 3, 3 and 1 epochs.',
            'Models see only the post-disaster image; the before image is not used.',
            'Mask R-CNN detections are merged without a tuned score threshold, which probably lowers its score.',
            'Overall damage mIoU is low. The outputs are not reliable enough to guide a real response.',
          ].map((t) => <li key={t} className="border-t border-navy/12 pt-3">{t}</li>)}
        </ul>
      </div>
    </section>
  );
}
