import { Reveal, SectionHead } from './ui';

const FLOW = [
  { title: 'Data', items: ['xBD imagery, 1024 × 1024 PNG', 'JSON building polygons (WKT)'] },
  { title: 'Preprocessing', items: ['src/preprocessing.py', 'Polygons → 5-class masks', 'Disaster-stratified split'] },
  { title: 'Training', items: ['src/dataset.py, src/models.py', 'PyTorch on an RTX 4060 laptop GPU', 'Jupyter notebooks 03–05'] },
  { title: 'Evaluation', items: ['src/evaluation.py', 'Confusion matrix → IoU, F1', 'CSV metrics, figures'] },
  { title: 'Serving', items: ['FastAPI demo, local only', 'This static site, built from exported results'] },
];
const STACK = [
  ['Python', 'Language of the whole ML pipeline'], ['PyTorch', 'Training and inference'], ['Torchvision', 'Mask R-CNN'],
  ['segmentation-models-pytorch', 'U-Net, DeepLabV3+, SegFormer'], ['Scikit-learn', 'KNN baseline'], ['NumPy · pandas', 'Arrays and metric tables'],
  ['Pillow · Matplotlib', 'Rasterising masks and figures'], ['CUDA', 'GPU acceleration'], ['Jupyter Notebook', 'Experiments'],
  ['FastAPI', 'Local inference API'], ['Next.js · TypeScript', 'This website'], ['Tailwind CSS · Motion', 'Styling and animation'],
];

export function Architecture() {
  return (
    <section id="architecture" className="section on-dark bg-navy text-paper">
      <div className="shell">
        <SectionHead dark eyebrow="Technical architecture" title="From raw polygons to this page">
          A compact, reproducible pipeline: shared source modules, one notebook per experiment, and every number on this site generated from the saved outputs.
        </SectionHead>
        <ol className="grid gap-9 lg:grid-cols-5 lg:gap-6">
          {FLOW.map((f, i) => (
            <li key={f.title} className="relative">
              <Reveal delay={i * 0.1} className="h-full rounded-2xl border border-teal/40 bg-slate p-5">
                <p className="eyebrow text-sage">0{i + 1}</p>
                <h3 className="mt-2 mb-3 text-lg font-bold">{f.title}</h3>
                <ul className="space-y-2 text-sm text-paper/70">{f.items.map((t) => <li key={t} className="break-words">{t}</li>)}</ul>
              </Reveal>
              {i < FLOW.length - 1 && <span aria-hidden className="absolute -bottom-7 left-1/2 -translate-x-1/2 text-xl text-orange lg:top-1/2 lg:-right-5 lg:bottom-auto lg:left-auto lg:translate-x-0 lg:-translate-y-1/2"><span className="lg:hidden">↓</span><span className="hidden lg:inline">→</span></span>}
            </li>
          ))}
        </ol>
        <ul className="mt-16 grid gap-px overflow-hidden rounded-2xl bg-paper/10 sm:grid-cols-2 lg:grid-cols-4">
          {STACK.map(([name, role]) => (
            <li key={name} className="bg-navy p-5 transition-colors hover:bg-slate">
              <p className="font-display font-bold break-words">{name}</p>
              <p className="mt-1 text-xs text-paper/60">{role}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
