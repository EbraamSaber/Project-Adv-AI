'use client';

import { MotionConfig } from 'motion/react';
import { About } from '@/components/About';
import { Architecture } from '@/components/Architecture';
import { Dataset } from '@/components/Dataset';
import { Demo } from '@/components/Demo';
import { Gallery } from '@/components/Gallery';
import { Hero } from '@/components/Hero';
import { Models } from '@/components/Models';
import { Nav } from '@/components/Nav';
import { Overview } from '@/components/Overview';
import { Pipeline } from '@/components/Pipeline';
import { Results } from '@/components/Results';
import { gallery } from '@/lib/data';

export default function Page() {
  return (
    <MotionConfig reducedMotion="user">
      <a href="#overview" className="btn btn-primary fixed top-3 left-3 z-[60] -translate-y-24 focus:translate-y-0">Skip to content</a>
      <Nav />
      <main>
        <Hero />
        <Overview />
        <Dataset />
        <Pipeline predictionTile={gallery.items[0].id} />
        <Gallery />
        <Models />
        <Results />
        <Architecture />
        <Demo />
      </main>
      <About />
    </MotionConfig>
  );
}
