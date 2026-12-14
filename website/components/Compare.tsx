'use client';

import { useState } from 'react';
import { tileUrl } from '@/lib/data';

/** Before/after slider over a co-registered pre- and post-disaster pair. */
export function Compare({ id, label, overlay }: { id: string; label: string; overlay?: boolean }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="frame">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-slate select-none">
        <img src={tileUrl(id, 'post')} alt={`After: ${label}`} loading="lazy" className="absolute inset-0 size-full object-cover" />
        {overlay && <img src={tileUrl(id, 'gt')} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-70" />}
        <img src={tileUrl(id, 'pre')} alt={`Before: ${label}`} loading="lazy" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
        <span className="eyebrow absolute top-3 left-3 rounded-full bg-navy/80 px-3 py-1 text-paper">Before</span>
        <span className="eyebrow absolute top-3 right-3 rounded-full bg-navy/80 px-3 py-1 text-paper">After</span>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-paper" style={{ left: `${pos}%` }}>
          <span className="absolute top-1/2 left-1/2 grid size-10 -translate-1/2 place-items-center rounded-full bg-paper text-sm font-bold text-navy shadow-lg">⇆</span>
        </div>
        <input
          type="range" min={0} max={100} value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label={`Reveal before and after imagery, ${label}`}
          className="absolute inset-0 size-full cursor-ew-resize opacity-0"
        />
      </div>
    </div>
  );
}
