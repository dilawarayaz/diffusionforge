# DiffusionForge — Watch AI Turn Noise Into an Image

Every AI image starts as pure static. DiffusionForge lets you press play and watch a diffusion process denoise noise into a picture, step by step — with the real schedule maths shown live.

**▶ Live demo:** https://diffusionforge-dilawars-projects-825d5766.vercel.app/

## Features

- **4 prompt presets** — sunset peaks, spiral galaxy, ocean dawn, neon city
- **Play / scrub the denoising** — from pure Gaussian noise to a clean image, with plain-English phase labels
- **Real controls from real generators** — denoising steps (5–50), classifier-free guidance scale (1–15), and seeds (same seed = same run, every time)
- **Live maths panel** — `x_t = √ᾱ_t·x_0 + √(1−ᾱ_t)·ε`, signal vs noise coefficients, SNR, and a signal-to-noise chart across the linear β schedule (1e-4 → 0.02, the DDPM recipe)
- **Download any frame as PNG** — grab the dreamy half-denoised stage, not just the final image

## Honest note

This is an educational simulation, not a trained model: the clean target image is painted procedurally on canvas, while the noise field, schedule, ᾱ/SNR maths and guidance-style sharpening follow the real diffusion recipe. No API keys, nothing uploaded — everything runs in your browser.

## Tech stack

Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS · Canvas

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Tests

```bash
node --experimental-strip-types test-lib.mts
```

18 checks: seeded RNG reproducibility, schedule monotonicity (β, ᾱ, SNR), target/noise ranges, frame convergence, RGBA conversion.

---

Built by [Dilawar Ayaz](https://github.com/dilawarayaz) — Tool #53 of a daily build-in-public portfolio series.
