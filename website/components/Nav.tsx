'use client';

import { motion, useScroll } from 'motion/react';
import { useEffect, useState } from 'react';

const LINKS = [
  ['overview', 'Overview'], ['dataset', 'Dataset'], ['method', 'Method'], ['gallery', 'Gallery'],
  ['models', 'Models'], ['results', 'Results'], ['architecture', 'Architecture'], ['demo', 'Demo'], ['about', 'About'],
] as const;

export function Nav() {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState('');
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    const onScroll = () => {
      setSolid(window.scrollY > 40);
      let current = '';
      for (const [id] of LINKS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) current = id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 text-paper transition-colors duration-300 ${solid || open ? 'bg-navy/95 backdrop-blur-md' : ''}`}>
      <nav aria-label="Main" className="shell flex h-16 items-center justify-between">
        <a href="#top" className="flex items-center gap-3 font-display text-sm font-extrabold tracking-tight">
          <img src="/icon.svg" alt="" className="size-8" />
          <span>xBD<span className="text-sage"> / Damage Intelligence</span></span>
        </a>
        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} aria-current={active === id ? 'true' : undefined} className={`rounded-full px-3 py-1.5 text-[0.82rem] font-medium transition-colors ${active === id ? 'bg-paper/12 text-paper' : 'text-paper/65 hover:text-paper'}`}>
                {label}
              </a>
            </li>
          ))}
        </ul>
        <button type="button" className="chip !border-paper/30 lg:hidden" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Menu'}
        </button>
      </nav>
      {open && (
        <ul id="mobile-menu" className="shell grid grid-cols-2 gap-1 pb-5 lg:hidden">
          {LINKS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-paper/10">{label}</a>
            </li>
          ))}
        </ul>
      )}
      <motion.div aria-hidden className="h-px origin-left bg-orange" style={{ scaleX: scrollYProgress }} />
    </header>
  );
}
