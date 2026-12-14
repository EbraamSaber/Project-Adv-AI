import { Reveal, SectionHead } from './ui';

const CARDS = [
  ['The problem', 'After a hurricane, fire or earthquake, responders need to know which buildings are damaged, how badly, and where. That picture shapes search, shelter and repair priorities.'],
  ['Why manual assessment is hard', 'Field surveys are slow and can put people at risk. Roads may be cut, affected areas can be vast, and analysts reading imagery by eye must inspect buildings one at a time.'],
  ['What satellite imagery adds', 'Satellites cover large areas without anyone entering them. Imagery taken before and after an event records the same rooftops in both states.'],
  ['Where segmentation helps', 'A segmentation model labels every pixel: background, or a building with a damage grade. The output is a map that can direct an analyst to the places to check first.'],
];

export function Overview() {
  return (
    <section id="overview" className="section">
      <div className="shell">
        <SectionHead eyebrow="Project overview" title="From a rooftop seen in orbit to a damage map">
          This project studies how far compact deep-learning models can go in finding buildings and grading their damage from a single post-disaster satellite tile.
        </SectionHead>
        <ol className="grid gap-px overflow-hidden rounded-2xl bg-navy/10 sm:grid-cols-2 lg:grid-cols-4">
          {CARDS.map(([title, body], i) => (
            <li key={title} className="bg-paper">
              <Reveal delay={i * 0.08} className="h-full p-7 transition-colors duration-300 hover:bg-white">
                <p className="num font-display text-sm font-bold text-orange">0{i + 1}</p>
                <h3 className="mt-8 mb-3 text-lg font-bold">{title}</h3>
                <p className="text-sm leading-relaxed text-ink-soft">{body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-ink-soft">This is a research prototype. Its accuracy, shown in full below, is not sufficient for operational decisions.</p>
      </div>
    </section>
  );
}
