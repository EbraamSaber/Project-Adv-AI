'use client';

import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { tileUrl } from '@/lib/data';
import { Legend } from './ui';

const TILE = 'santa-rosa-wildfire_00000084';
const VIEWS = [['pre', 'Before'], ['post', 'After'], ['map', 'Damage map']] as const;
const WORDS = [['Seeing', 'Beyond', 'the', 'Disaster.'], ['Understanding', 'the', 'Damage.']];

export function Hero() {
  const [view, setView] = useState<'pre' | 'post' | 'map'>('post');
  const [replay, setReplay] = useState(true);
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 900], [0, reduced ? 0 : 110]);
  const choose = (v: 'pre' | 'post' | 'map') => { setReplay(false); setView(v); };
  let n = 0;

  return (
    <section id="top" className="on-dark relative flex min-h-svh flex-col justify-end overflow-hidden bg-navy text-paper">
      <motion.div style={{ y }} className="absolute inset-0">
        <img src={tileUrl(TILE, 'pre')} alt="" className="absolute inset-0 size-full object-cover" fetchPriority="high" />
        <img src={tileUrl(TILE, 'post')} alt="Santa Rosa neighbourhood after the wildfire, seen from satellite" className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${replay ? 'wipe' : ''} ${view === 'pre' ? 'opacity-0' : 'opacity-100'}`} />
        <img src={tileUrl(TILE, 'gt')} alt="" className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${view === 'map' ? 'opacity-70' : 'opacity-0'}`} />
        {replay && <div aria-hidden className="scan motion-reduce:hidden absolute inset-y-0 w-0.5 bg-orange shadow-[0_0_30px_6px_rgb(217_139_97/0.55)]" />}
      </motion.div>
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgb(16_27_43/0.95)_0%,rgb(16_27_43/0.78)_42%,rgb(16_27_43/0.2)_100%)]" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-56 bg-[linear-gradient(0deg,#101b2b,transparent)]" />

      <div className="shell relative pt-28 pb-10">
        <ul className="mb-7 flex flex-wrap gap-2">
          {['Computer Vision', 'Image Segmentation', 'Disaster Intelligence'].map((t) => (
            <li key={t} className="eyebrow rounded-full border border-paper/25 bg-navy/40 px-3.5 py-1.5 text-sand">{t}</li>
          ))}
        </ul>
        <h1 className="max-w-4xl text-[clamp(2.5rem,6.4vw,5.4rem)] leading-[1.03] font-extrabold">
          {WORDS.map((line, i) => (
            <span key={i} className={`block ${i === 1 ? 'text-sand' : ''}`}>
              {line.map((w) => (
                <motion.span key={w + n} className="mr-[0.24em] inline-block" initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + n++ * 0.09, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
                  {w}
                </motion.span>
              ))}
            </span>
          ))}
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-paper/85 md:text-lg">
          An AI-powered approach to building segmentation and post-disaster damage assessment using satellite imagery and deep learning.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#overview" className="btn btn-primary">Explore the Project</a>
          <a href="#results" className="btn btn-ghost">View Results</a>
        </div>

        <div className="mt-14 flex flex-wrap items-end justify-between gap-5 border-t border-paper/15 pt-5">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Hero image layer">
            {VIEWS.map(([v, label]) => (
              <button key={v} type="button" className="chip" aria-pressed={view === v} onClick={() => choose(v)}>{label}</button>
            ))}
          </div>
          <div className="text-right text-xs text-paper/70">
            {view === 'map' && <Legend unclassified className="mb-2 justify-end" />}
            <p>Santa Rosa wildfire · xBD tile 084 · {view === 'map' ? 'ground-truth annotation, not a model prediction' : 'real dataset imagery'}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
