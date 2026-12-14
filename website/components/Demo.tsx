'use client';

import { useCallback, useEffect, useState } from 'react';
import { tileUrl } from '@/lib/data';
import { Legend, Reveal, SectionHead } from './ui';

type Health = { ok: boolean; reason: string; device: string; checkpoint: string | null };
type Result = { ok: boolean; error?: string; overlay: string; mask: string; ms: number; device: string; notes: string[]; shares: { name: string; share: number }[] };

const SAMPLE = 'hurricane-harvey_00000448';
const COLOURS: Record<string, string> = { background: '#c9d2d0', 'no-damage': 'var(--c-no-damage)', minor: 'var(--c-minor)', major: 'var(--c-major)', destroyed: 'var(--c-destroyed)' };

/** Connects only to an inference server that really exists; nothing is simulated. */
function apiBase() {
  if (process.env.NEXT_PUBLIC_DEMO_API) return process.env.NEXT_PUBLIC_DEMO_API;
  return ['localhost', '127.0.0.1'].includes(window.location.hostname) ? 'http://127.0.0.1:8000' : null;
}

export function Demo() {
  const [state, setState] = useState<'checking' | 'online' | 'offline' | 'hosted'>('checking');
  const [health, setHealth] = useState<Health | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<Blob | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const check = useCallback(async () => {
    const base = apiBase();
    if (!base) return setState('hosted');
    setState('checking');
    try {
      const h: Health = await (await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(20000) })).json();
      setHealth(h);
      setState('online');
    } catch {
      setState('offline');
    }
  }, []);
  useEffect(() => { check(); }, [check]);
  useEffect(() => () => { if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);

  const select = (blob: Blob) => {
    setError('');
    setResult(null);
    if (!blob.type.startsWith('image/')) return setError('Choose an image file (PNG, JPEG or WebP).');
    setFile(blob);
    setPreview(URL.createObjectURL(blob));
  };
  const useSample = async () => select(await (await fetch(tileUrl(SAMPLE, 'post'))).blob());

  const run = async () => {
    const base = apiBase();
    if (!base || !file) return;
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      body.append('post', file, 'tile');
      const data: Result = await (await fetch(`${base}/api/predict`, { method: 'POST', body })).json();
      if (!data.ok) throw new Error(data.error ?? 'Prediction failed');
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Prediction failed');
    } finally {
      setBusy(false);
    }
  };

  const ready = state === 'online' && health?.ok;
  return (
    <section id="demo" className="section">
      <div className="shell">
        <SectionHead eyebrow="Interactive demonstration" title={'Run the trained U\u2011Net on your own tile'}>
          Inference runs on the project machine through the FastAPI app in this repository. The model is not bundled into the website, and nothing here is simulated.
        </SectionHead>
        <Reveal className="card p-6 md:p-9">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="flex items-center gap-2.5 text-sm font-semibold">
              <span className={`size-2.5 rounded-full ${ready ? 'bg-teal' : state === 'checking' ? 'animate-pulse bg-sand' : 'bg-orange'}`} />
              {state === 'checking' && 'Looking for the local inference server…'}
              {ready && `Local model ready · ${health!.checkpoint?.replaceAll('\\', '/')} on ${health!.device.toUpperCase()}`}
              {state === 'online' && !health?.ok && health?.reason}
              {state === 'offline' && 'Local inference server is not running'}
              {state === 'hosted' && 'Live inference is available only when the project is run locally'}
            </p>
            {state !== 'hosted' && <button type="button" className="chip" onClick={check}>Check again</button>}
          </div>

          {(state === 'offline' || state === 'hosted') && (
            <div className="mb-6 rounded-xl bg-paper p-5 text-sm">
              <p className="mb-2">To enable it, run this from the project root{state === 'hosted' ? ' and open the site on the same machine' : ', then press “Check again”'}:</p>
              <pre className="overflow-x-auto rounded-lg bg-navy p-4 text-paper"><code>{'pip install fastapi uvicorn python-multipart pillow\nuvicorn app.main:app'}</code></pre>
              <p className="mt-3 text-ink-soft">The gallery above shows predictions that were computed offline from the same checkpoints.</p>
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) select(e.dataTransfer.files[0]); }}
                className="relative flex aspect-square cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-navy/25 text-center transition-colors hover:border-teal focus-within:border-orange"
              >
                {preview ? <img src={preview} alt="Selected tile" className="absolute inset-0 size-full object-contain" /> : (
                  <span className="p-6">
                    <span className="block font-display text-lg font-bold">Drop a post-disaster tile</span>
                    <span className="mt-1 block text-sm text-ink-soft">or click to choose an image. It stays on your machine.</span>
                  </span>
                )}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && select(e.target.files[0])} />
              </label>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" className="btn btn-primary" onClick={run} disabled={!ready || !file || busy}>{busy ? 'Running model…' : 'Run prediction'}</button>
                <button type="button" className="chip" onClick={useSample}>Use a sample validation tile</button>
              </div>
              {error && <p role="alert" className="mt-3 text-sm font-semibold text-[#a23b12]">{error}</p>}
            </div>
            <div>
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-navy text-paper">
                {result ? <img src={result.overlay} alt="Model prediction blended over the uploaded tile" className="size-full object-contain" /> : <p className="p-6 text-center text-sm text-paper/60">{busy ? 'Running…' : 'The model’s prediction appears here.'}</p>}
              </div>
              {result && (
                <div className="mt-4">
                  <ul className="space-y-1.5 text-sm">
                    {result.shares.map((s) => (
                      <li key={s.name} className="flex items-center gap-2"><span className="size-3 rounded-[3px]" style={{ background: COLOURS[s.name] }} />{s.name}<span className="num ml-auto">{s.share.toFixed(2)}%</span></li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-ink-soft">Share of tile pixels · {result.ms} ms on {result.device.toUpperCase()}. {result.notes.join(' ')}</p>
                </div>
              )}
              <Legend className="mt-4" />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
