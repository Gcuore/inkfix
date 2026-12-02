"use client";

import { useEffect, useRef } from "react";

export default function Backdrop({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let frame = 0;
    let dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const paint = (time: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      context.fillStyle = dark ? "#07080f" : "#eceef5";
      context.fillRect(0, 0, w, h);

      const palette = dark
        ? ["#3b2bff", "#0a97b5", "#a21caf", "#1d4ed8"]
        : ["#c3d3ff", "#ffd8c7", "#dcc9ff", "#bdeee2"];

      context.globalCompositeOperation = dark ? "lighter" : "source-over";
      const t = active ? time / 1000 : 0;
      const blobs = [
        {
          x: 0.2 + Math.sin(t * 0.11) * 0.08,
          y: 0.2 + Math.cos(t * 0.09) * 0.06,
          r: 0.52,
          c: 0,
        },
        {
          x: 0.82 + Math.cos(t * 0.07) * 0.05,
          y: 0.28 + Math.sin(t * 0.12) * 0.07,
          r: 0.46,
          c: 1,
        },
        {
          x: 0.65 + Math.sin(t * 0.08 + 2) * 0.07,
          y: 0.82 + Math.cos(t * 0.1) * 0.05,
          r: 0.55,
          c: 2,
        },
        {
          x: 0.18 + Math.cos(t * 0.06 + 4) * 0.06,
          y: 0.85 + Math.sin(t * 0.09) * 0.05,
          r: 0.42,
          c: 3,
        },
      ];

      for (const blob of blobs) {
        const cx = blob.x * w;
        const cy = blob.y * h;
        const radius = Math.max(w, h) * blob.r;
        const gradient = context.createRadialGradient(
          cx,
          cy,
          0,
          cx,
          cy,
          radius,
        );
        gradient.addColorStop(0, palette[blob.c]);
        gradient.addColorStop(0.55, palette[blob.c] + "55");
        gradient.addColorStop(1, palette[blob.c] + "00");
        context.fillStyle = gradient;
        context.fillRect(0, 0, w, h);
      }

      context.globalCompositeOperation = "source-over";
      const vignette = context.createLinearGradient(0, 0, 0, h);
      vignette.addColorStop(
        0,
        dark ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.12)",
      );
      vignette.addColorStop(
        1,
        dark ? "rgba(0,0,0,0.5)" : "rgba(255,255,255,0.35)",
      );
      context.fillStyle = vignette;
      context.fillRect(0, 0, w, h);
    };

    const loop = (time: number) => {
      paint(time);
      if (active) frame = window.requestAnimationFrame(loop);
    };

    const onTheme = () => {
      dark = media.matches;
      paint(0);
    };

    resize();
    paint(0);
    if (active) frame = window.requestAnimationFrame(loop);

    window.addEventListener("resize", resize);
    media.addEventListener("change", onTheme);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      media.removeEventListener("change", onTheme);
    };
  }, [active]);

  return (
    <canvas
      ref={ref}
      className="ambient"
      data-glisse-backdrop=""
      aria-hidden="true"
    />
  );
}
