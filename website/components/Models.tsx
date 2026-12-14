import { MODELS, evaluation, fmt, int, knn } from '@/lib/data';
import { Reveal, SectionHead } from './ui';

export function Models() {
  return (
    <section id="models" className="section">
      <div className="shell">
        <SectionHead eyebrow="Machine learning models" title="Four networks and one deliberately simple baseline">
          Three semantic segmentation models label every pixel directly. Mask R-CNN is an instance segmentation model: it finds individual buildings, and its masks are then merged so all four are scored the same way.
        </SectionHead>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {MODELS.map((m, i) => {
            const r = evaluation.models[m.id];
            return (
              <Reveal key={m.id} delay={i * 0.07} className="h-full">
                <article className="card flex h-full flex-col p-6 transition-transform duration-300 hover:-translate-y-1.5">
                  <p className={`eyebrow w-fit rounded-full px-3 py-1 ${m.type === 'Instance' ? 'bg-sand/60' : 'bg-teal/15 text-teal-deep'}`}>{m.type}</p>
                  <h3 className="mt-5 text-2xl font-extrabold">{m.name}</h3>
                  <p className="text-xs font-medium text-ink-soft">{m.backbone}</p>
                  <p className="mt-4 text-sm leading-relaxed text-ink-soft">{m.purpose}</p>
                  <dl className="mt-auto grid grid-cols-2 gap-y-4 pt-7">
                    {[['mIoU', fmt(r.mIoU)], ['mF1', fmt(r.mF1)], ['Parameters', `${(r.params / 1e6).toFixed(1)} M`], ['Training', `${m.epochs} epoch${m.epochs > 1 ? 's' : ''}`]].map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-[0.7rem] text-ink-soft">{k}</dt>
                        <dd className="num font-display text-lg font-extrabold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              </Reveal>
            );
          })}
        </div>
        <Reveal className="mt-4 grid gap-6 rounded-[18px] border-2 border-dashed border-navy/20 p-6 md:grid-cols-[1fr_auto] md:items-center md:p-8">
          <div>
            <p className="eyebrow text-ink-soft">Baseline · not a deep-learning model</p>
            <h3 className="mt-2 text-2xl font-extrabold">K-nearest neighbours on RGB values</h3>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
              Each pixel is classified from its three colour values alone (k = {knn.k}), with no shape, texture or neighbourhood. It predicts background almost everywhere, showing that colour by itself cannot see damage. It was scored on {int(knn.pixelsPerImage)} sampled pixels from each of {knn.valImages} validation tiles, so it is not ranked against the networks above.
            </p>
          </div>
          <dl className="flex gap-8">
            {[['mIoU', fmt(knn.mIoU)], ['mF1', fmt(knn.mF1)]].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-ink-soft">{k}</dt>
                <dd className="num font-display text-4xl font-extrabold">{v}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}
