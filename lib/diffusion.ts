// DiffusionForge core: a seeded, educational simulation of the diffusion
// process behind AI image generators (DDPM-style forward noising +
// DDIM-flavoured reverse denoising). No trained model, no API keys —
// the "target image" is painted procedurally per prompt preset and the
// maths (noise schedule, alpha-bar, SNR, x_t mixing) is the real thing.

export type PresetId = "sunset" | "galaxy" | "ocean" | "city";
export const PRESETS: { id: PresetId; label: string; prompt: string }[] = [
  { id: "sunset", label: "🌅 Sunset peaks", prompt: "a golden sunset over mountain peaks, warm sky" },
  { id: "galaxy", label: "🌌 Galaxy", prompt: "a spiral galaxy in deep space, stars and nebula" },
  { id: "ocean", label: "🌊 Ocean dawn", prompt: "calm ocean at dawn, sun reflecting on waves" },
  { id: "city", label: "🌃 Neon city", prompt: "a neon city skyline at night, glowing windows" },
];

export const SIZE = 96; // pixels per side of the simulated latent image

/** Deterministic PRNG (mulberry32) so a seed always reproduces a run. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard-normal sample via Box–Muller from a uniform source. */
export function gaussian(rand: () => number): number {
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export interface SchedulePoint { t: number; beta: number; alpha: number; alphaBar: number; snr: number }

/** Linear beta schedule (DDPM paper: 1e-4 → 0.02) over T steps. */
export function noiseSchedule(T: number): SchedulePoint[] {
  const out: SchedulePoint[] = [];
  let alphaBar = 1;
  for (let t = 0; t < T; t++) {
    const beta = T === 1 ? 0.02 : 0.0001 + (0.02 - 0.0001) * (t / (T - 1));
    const alpha = 1 - beta;
    alphaBar *= alpha;
    out.push({ t, beta, alpha, alphaBar, snr: alphaBar / (1 - alphaBar) });
  }
  return out;
}

type RGB = [number, number, number];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mix = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/** Paint the clean target image x0 procedurally for a preset (values 0..1). */
export function paintTarget(preset: PresetId, seed: number): Float32Array {
  const rand = mulberry32(seed * 7919 + preset.length * 131);
  const img = new Float32Array(SIZE * SIZE * 3);
  const stars = Array.from({ length: 260 }, () => ({ x: rand(), y: rand(), b: 0.4 + rand() * 0.6 }));
  const buildings = Array.from({ length: 14 }, (_, i) => ({ x: i / 14, w: 0.055 + rand() * 0.03, h: 0.3 + rand() * 0.45, hue: rand() }));
  const windows = Array.from({ length: 420 }, () => ({ x: rand(), y: 0.45 + rand() * 0.55, b: rand() }));
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE, v = y / SIZE;
      let c: RGB = [0, 0, 0];
      if (preset === "sunset") {
        c = v < 0.62 ? mix([0.98, 0.45, 0.25], [0.25, 0.15, 0.55], Math.max(0, 0.62 - v) / 0.62)
                     : mix([0.12, 0.08, 0.28], [0.05, 0.03, 0.14], (v - 0.62) / 0.38);
        const dSun = Math.hypot(u - 0.5, (v - 0.58) * 1.15);
        if (dSun < 0.16) c = mix([1, 0.85, 0.45], c, Math.max(0, dSun / 0.16 - 0.55));
        const ridge = 0.62 + 0.16 * Math.abs(Math.sin(u * 9 + 1.2)) + 0.07 * Math.sin(u * 23);
        if (v > ridge) c = mix([0.16, 0.1, 0.3], [0.04, 0.03, 0.1], (v - ridge) * 2);
      } else if (preset === "galaxy") {
        c = [0.02, 0.02, 0.07];
        const dx = u - 0.5, dy = (v - 0.5) * 1.5;
        const r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        const arm = Math.exp(-r * 4.2) * (0.55 + 0.45 * Math.sin(ang * 2 + r * 14));
        c = mix(c, [0.55, 0.35, 0.95], Math.min(1, arm));
        c = mix(c, [1, 0.9, 0.7], Math.exp(-r * r * 55));
        for (const s of stars) if (Math.abs(s.x - u) < 0.006 && Math.abs(s.y - v) < 0.006) c = mix(c, [1, 1, 1], s.b);
      } else if (preset === "ocean") {
        c = v < 0.5 ? mix([0.95, 0.65, 0.4], [0.35, 0.55, 0.9], (0.5 - v) / 0.5)
                    : mix([0.1, 0.45, 0.65], [0.02, 0.15, 0.35], (v - 0.5) / 0.5);
        const dSun = Math.hypot(u - 0.5, (v - 0.48) * 1.2);
        if (dSun < 0.11) c = mix([1, 0.9, 0.6], c, dSun / 0.11 * 0.6);
        if (v >= 0.5) {
          const glint = Math.exp(-Math.pow((u - 0.5) * 6, 2)) * (0.5 + 0.5 * Math.sin(v * 160 + Math.sin(u * 40) * 3));
          c = mix(c, [1, 0.8, 0.5], Math.max(0, glint) * 0.55);
          c = mix(c, [0.7, 0.9, 1], Math.max(0, Math.sin(u * 30 + v * 90)) * 0.08);
        }
      } else {
        c = mix([0.05, 0.03, 0.16], [0.16, 0.05, 0.3], v);
        for (const s of stars.slice(0, 90)) if (Math.abs(s.x - u) < 0.005 && Math.abs(s.y * 0.5 - v) < 0.005) c = mix(c, [1, 1, 1], s.b * 0.8);
        for (const b of buildings) {
          if (u >= b.x && u < b.x + b.w && v > 1 - b.h) c = mix([0.04, 0.04, 0.1], [0.1, 0.06, 0.2], b.hue);
        }
        for (const w of windows) if (Math.abs(w.x - u) < 0.007 && Math.abs(w.y - v) < 0.007 && w.b > 0.35)
          c = w.b > 0.8 ? [0.4, 0.95, 1] : [1, 0.8, 0.35];
        if (v > 0.96) c = [0.25, 0.1, 0.45];
      }
      const i = (y * SIZE + x) * 3;
      img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2];
    }
  }
  return img;
}

/** Seeded Gaussian noise field ε, same shape as the image (values ~N(0,1)). */
export function noiseField(seed: number): Float32Array {
  const rand = mulberry32(seed * 2654435761 % 4294967296);
  const n = new Float32Array(SIZE * SIZE * 3);
  for (let i = 0; i < n.length; i++) n[i] = gaussian(rand);
  return n;
}

/**
 * The forward-diffusion closed form every diffusion model is built on:
 *   x_t = √ᾱ_t · x_0 + √(1−ᾱ_t) · ε
 * guidance (classifier-free guidance scale, 1..15) sharpens the model's
 * predicted clean image: low guidance = dreamy/blurred estimate,
 * high guidance = saturated, prompt-locked estimate.
 */
export function frameAt(x0: Float32Array, eps: Float32Array, alphaBar: number, guidance: number): Float32Array {
  const out = new Float32Array(x0.length);
  const signal = Math.sqrt(alphaBar), noise = Math.sqrt(1 - alphaBar);
  // Predicted-x0 estimate: a blurred version of x0 (the "model" is unsure
  // early on). Guidance pushes the estimate away from the grey mean.
  const blurK = Math.min(0.85, (1 - alphaBar) * 0.9) / Math.max(1, guidance * 0.55);
  const sat = 1 + (guidance - 1) * 0.035 * (1 - alphaBar);
  for (let p = 0; p < SIZE * SIZE; p++) {
    const i = p * 3;
    const mean = (x0[i] + x0[i + 1] + x0[i + 2]) / 3;
    for (let ch = 0; ch < 3; ch++) {
      let est = lerp(x0[i + ch], mean, blurK);          // unsure → washed out
      est = 0.5 + (est - 0.5) * sat;                     // guidance → punchier
      out[i + ch] = signal * est + noise * (0.5 + eps[i + ch] * 0.28);
    }
  }
  return out;
}

/** Convert a float frame to RGBA bytes for canvas ImageData. */
export function toRGBA(frame: Float32Array): Uint8ClampedArray<ArrayBuffer> {
  const rgba = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let p = 0; p < SIZE * SIZE; p++) {
    for (let ch = 0; ch < 3; ch++) rgba[p * 4 + ch] = Math.max(0, Math.min(1, frame[p * 3 + ch])) * 255;
    rgba[p * 4 + 3] = 255;
  }
  return rgba;
}

/** Plain-English phase label for a point in the reverse process. */
export function phaseLabel(progress: number): string {
  if (progress < 0.08) return "Pure noise — the model sees static";
  if (progress < 0.3) return "Blobs of colour appear — layout is forming";
  if (progress < 0.55) return "Shapes emerge — the prompt is taking hold";
  if (progress < 0.82) return "Details sharpen — edges and light lock in";
  if (progress < 1) return "Final polish — texture and contrast settle";
  return "Clean image — denoising complete";
}
