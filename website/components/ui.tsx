'use client';

import { animate, motion, useInView, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CLASSES } from '@/lib/data';

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHead({ eyebrow, title, children, dark }: { eyebrow: string; title: string; children?: ReactNode; dark?: boolean }) {
  return (
    <Reveal className="mb-12 max-w-3xl md:mb-16">
      <p className={`eyebrow mb-4 ${dark ? 'text-sage' : 'text-teal-deep'}`}>{eyebrow}</p>
      <h2 className="text-3xl font-extrabold leading-[1.1] md:text-5xl">{title}</h2>
      {children && <p className={`mt-5 text-base leading-relaxed md:text-lg ${dark ? 'text-paper/75' : 'text-ink-soft'}`}>{children}</p>}
    </Reveal>
  );
}

/** Counts up once when scrolled into view. The final value is in the server-rendered HTML. */
export function Counter({ value, decimals = 0, suffix = '' }: { value: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduced = useReducedMotion();
  const format = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
  const [text, setText] = useState(() => format(value));
  useEffect(() => {
    if (!inView || reduced) return;
    const controls = animate(0, value, { duration: 1.4, ease: 'easeOut', onUpdate: (v) => setText(format(v)) });
    return () => controls.stop();
    // format depends only on the props below
  }, [inView, reduced, value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref} className="num">{text}</span>;
}

export function Legend({ unclassified, className = '' }: { unclassified?: boolean; className?: string }) {
  const items: { label: string; color: string }[] = [...CLASSES];
  if (unclassified) items.push({ label: 'Un-classified', color: 'var(--c-unclassified)' });
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium ${className}`}>
      {items.map((c) => (
        <li key={c.label} className="flex items-center gap-2">
          <span className="size-3 rounded-[3px]" style={{ background: c.color }} />
          {c.label}
        </li>
      ))}
    </ul>
  );
}
