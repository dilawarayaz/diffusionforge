"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { PRESETS, SIZE, frameAt, noiseField, noiseSchedule, paintTarget, phaseLabel, toRGBA, type PresetId } from "../lib/diffusion";

export default function Home() {
  const [preset, setPreset] = useState<PresetId>("sunset");
  const [seed, setSeed] = useState(42);
  const [steps, setSteps] = useState(30);
  const [guidance, setGuidance] = useState(7.5);
  const [step, setStep] = useState(0); // 0 = pure noise … steps = clean
  const [playing, setPlaying] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const schedule = useMemo(() => noiseSchedule(steps), [steps]);
  const x0 = useMemo(() => paintTarget(preset, seed), [preset, seed]);
  const eps = useMemo(() => noiseField(seed), [seed]);
  const progress = steps === 0 ? 1 : step / steps;
  // Reverse process: step 0 → t = steps-1 (noisiest), step = steps → clean.
  const alphaBar = step >= steps ? 1 : schedule[steps - 1 - step].alphaBar;
  const snr = alphaBar >= 1 ? Infinity : alphaBar / (1 - alphaBar);
  const prompt = PRESETS.find((p) => p.id === preset)!.prompt;

  useEffect(() => { setStep(0); setPlaying(false); }, [preset, seed, steps]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setStep((s) => {
      if (s >= steps) { setPlaying(false); return s; }
      return s + 1;
    }), Math.max(40, 2600 / steps));
    return () => clearInterval(id);
  }, [playing, steps]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    const img = new ImageData(toRGBA(frameAt(x0, eps, alphaBar, guidance)), SIZE, SIZE);
    const off = document.createElement("canvas"); off.width = SIZE; off.height = SIZE;
    off.getContext("2d")!.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = progress > 0.55;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  }, [x0, eps, alphaBar, guidance, progress]);

  const download = () => {
    const a = document.createElement("a");
    a.download = `diffusionforge-${preset}-seed${seed}-step${step}.png`;
    a.href = canvasRef.current!.toDataURL("image/png");
    a.click();
  };

  const maxSnr = Math.log10(schedule[0].snr + 1);
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <header className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-fuchsia-300">Tool #53 · Build in public</p>
        <h1 className="mt-2 text-4xl font-black sm:text-5xl">Diffusion<span className="text-fuchsia-400">Forge</span></h1>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">Every AI image starts as TV static. Press play and watch a diffusion process denoise pure noise into a picture — step by step, with the real schedule maths underneath.</p>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-3xl border border-white/10 bg-white/5 p-4">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.id} onClick={() => setPreset(p.id)} className={`rounded-full px-4 py-2 text-sm font-semibold ${preset === p.id ? "bg-fuchsia-500 text-white" : "bg-white/10 hover:bg-white/20"}`}>{p.label}</button>
            ))}
          </div>
          <p className="mt-3 rounded-xl bg-black/40 px-4 py-2 font-mono text-sm text-fuchsia-200">“{prompt}”</p>
          <canvas ref={canvasRef} width={576} height={576} className="mt-4 aspect-square w-full rounded-2xl border border-white/10" aria-label="Diffusion denoising canvas" />
          <div className="mt-4 flex items-center gap-3">
            <button onClick={() => { if (step >= steps) setStep(0); setPlaying(!playing); }} className="rounded-full bg-fuchsia-500 px-6 py-3 font-bold hover:bg-fuchsia-400">{playing ? "⏸ Pause" : step >= steps ? "↻ Replay" : "▶ Denoise"}</button>
            <input type="range" min={0} max={steps} value={step} onChange={(e) => { setPlaying(false); setStep(+e.target.value); }} className="flex-1 accent-fuchsia-400" aria-label="Denoising step" />
            <span className="w-20 text-right font-mono text-sm">step {step}/{steps}</span>
          </div>
          <p className="mt-2 text-center text-sm text-slate-300">{phaseLabel(progress)}</p>
          <div className="mt-3 flex justify-center gap-2">
            <button onClick={download} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">⬇ Download this frame (PNG)</button>
            <button onClick={() => setSeed(Math.floor(Math.random() * 100000))} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">🎲 New seed</button>
          </div>
        </section>

        <aside className="space-y-5">
          <section className="rounded-3xl border border-white/10 bg-white/5 p-5">
            <h2 className="font-bold">Controls — like a real generator</h2>
            <label className="mt-4 block text-sm">Denoising steps: <b>{steps}</b><span className="block text-xs text-slate-400">More steps = smoother journey, same destination.</span>
              <input type="range" min={5} max={50} value={steps} onChange={(e) => setSteps(+e.target.value)} className="w-full accent-fuchsia-400" /></label>
            <label className="mt-4 block text-sm">Guidance scale (CFG): <b>{guidance.toFixed(1)}</b><span className="block text-xs text-slate-400">Low = dreamy &amp; washed out. High = saturated, prompt-locked.</span>
              <input type="range" min={1} max={15} step={0.5} value={guidance} onChange={(e) => setGuidance(+e.target.value)} className="w-full accent-fuchsia-400" /></label>
            <label className="mt-4 block text-sm">Seed
              <input type="number" value={seed} onChange={(e) => setSeed(Math.abs(+e.target.value) || 0)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono" /></label>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-5 font-mono text-sm">
            <h2 className="font-sans font-bold">Under the hood, live</h2>
            <p className="mt-3 text-slate-300">x<sub>t</sub> = √ᾱ<sub>t</sub>·x<sub>0</sub> + √(1−ᾱ<sub>t</sub>)·ε</p>
            <div className="mt-3 space-y-1 text-slate-300">
              <p>signal √ᾱ&nbsp;&nbsp;= <b className="text-emerald-300">{Math.sqrt(alphaBar).toFixed(3)}</b></p>
              <p>noise √(1−ᾱ) = <b className="text-rose-300">{Math.sqrt(1 - alphaBar).toFixed(3)}</b></p>
              <p>SNR = <b className="text-sky-300">{snr === Infinity ? "∞ (clean)" : snr.toFixed(2)}</b></p>
            </div>
            <p className="mt-3 font-sans text-xs text-slate-400">Signal-to-noise across the schedule (log scale) — the model&apos;s job gets easier every step:</p>
            <div className="mt-2 flex h-16 items-end gap-[2px]">
              {schedule.map((s, i) => (
                <div key={s.t} title={`t=${s.t}`} className={`flex-1 rounded-t ${steps - 1 - step === i ? "bg-fuchsia-400" : "bg-white/25"}`} style={{ height: `${8 + (Math.log10(s.snr + 1) / (maxSnr || 1)) * 92}%` }} />
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-5 text-sm text-slate-300">
            <h2 className="font-bold text-white">Honest note</h2>
            <p className="mt-2">This is an educational simulation, not a trained model: the clean image is painted procedurally and the noise/schedule maths (linear β schedule, ᾱ, SNR, CFG-style sharpening) is the real DDPM recipe. No API keys, nothing uploaded — it all runs in your browser.</p>
          </section>
        </aside>
      </div>
      <footer className="mt-10 text-center text-sm text-slate-400">Built by Dilawar Ayaz with Next.js, TypeScript &amp; Tailwind CSS · 100% client-side</footer>
    </main>
  );
}
