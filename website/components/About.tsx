import { REPO_URL, tileUrl } from '@/lib/data';
import { Reveal } from './ui';

export function About() {
  return (
    <footer id="about" className="on-dark relative overflow-hidden bg-navy text-paper">
      <img src={tileUrl('midwest-flooding_00000340', 'post')} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-20" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,#101b2b_30%,transparent)]" />
      <div className="section shell relative">
        <Reveal>
          <p className="eyebrow mb-4 text-sage">About the project</p>
          <h2 className="max-w-3xl text-3xl font-extrabold md:text-5xl">AI-Based Disaster Damage Assessment &amp; Building Segmentation</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            <div>
              <h3 className="eyebrow mb-3 text-sand">Research objective</h3>
              <p className="text-sm leading-relaxed text-paper/75">To build and compare segmentation models that locate buildings in post-disaster satellite imagery and grade their damage, and to report honestly where they fail.</p>
            </div>
            <div>
              <h3 className="eyebrow mb-3 text-sand">Technologies</h3>
              <p className="text-sm leading-relaxed text-paper/75">Python, PyTorch, Torchvision, segmentation-models-pytorch, scikit-learn, Jupyter, FastAPI, Next.js.</p>
            </div>
            <div className="md:col-span-3 lg:col-span-1">
              <h3 className="eyebrow mb-3 text-sand">Development Team</h3>
              <ul className="grid grid-cols-3 gap-x-3 gap-y-3 font-display text-sm font-bold sm:text-base lg:text-sm xl:text-base leading-snug">
                {['Ebraam Saber', 'Peter Peshoy', 'David Farid', 'Aml Abdelrhman', 'Habiba Yasser', 'Razan Elkhateeb'].map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
              <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn btn-ghost mt-4">View on GitHub ↗</a>
            </div>
          </div>
        </Reveal>
        <div className="mt-20 flex flex-wrap justify-between gap-4 border-t border-paper/15 pt-6 text-xs text-paper/55">
          <p className="max-w-3xl">Imagery and annotations: xBD dataset (Gupta et al., “Creating xBD: A Dataset for Assessing Building Damage from Satellite Imagery”, 2019), imagery from Maxar’s Open Data Program, CC BY-NC-SA 4.0. Shown here for non-commercial research.</p>
          <a href="#top" className="font-semibold text-paper hover:underline">Back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}
