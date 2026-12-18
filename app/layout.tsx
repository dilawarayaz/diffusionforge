import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "DiffusionForge — Watch AI Turn Noise Into an Image",
  description: "An interactive diffusion visualizer: start from pure noise and denoise step by step into an image. Noise schedule, SNR, guidance scale and seeds — the maths behind AI image generators, in your browser.",
  keywords: ["diffusion model", "AI image generation", "DDPM", "denoising", "stable diffusion explained"],
  openGraph: { title: "DiffusionForge — From static to a sunset", description: "Scrub through the denoising steps every AI image generator runs, and see signal replace noise.", type: "website" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="bg-[#070512] text-slate-100 antialiased">{children}</body></html>);
}
