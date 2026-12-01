export type InkMode = "ink" | "mono";

export function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [30, 64, 175];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Rewrites pixels in place.
 *
 * "ink" keeps colored pixels as they are and only re-inks neutral dark pixels
 * (black text, lines, scans). "mono" maps every pixel onto a single ink ramp,
 * which is what you want for a true single-color print run.
 *
 * Darkness is measured with the Rec. 601 luma weights, then clamped between a
 * paper white point and a solid-ink black point so scanned paper noise does not
 * turn into ink. `coverage` (0.5 - 1.5) is a gamma: above 1 lays down more ink
 * in midtones, below 1 keeps them lighter.
 */
export function recolorPixels(
  data: Uint8ClampedArray,
  ink: [number, number, number],
  mode: InkMode,
  coverage: number,
): void {
  const [inkR, inkG, inkB] = ink;
  const gamma = 1 / Math.min(1.5, Math.max(0.5, coverage));
  // Paper in scans is rarely pure white (often 215-240), so anything lighter
  // than `white` stays untouched and the remaining ramp is rescaled past
  // `floor`. Without this a grey scan background would soak up ink.
  const white = 240;
  const black = 12;
  const span = white - black;
  const floor = 0.09;
  const neutralChroma = 26;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    let darkness = (white - luma) / span;
    if (darkness <= floor) continue;
    if (darkness > 1) darkness = 1;
    darkness = (darkness - floor) / (1 - floor);
    if (gamma !== 1) darkness = Math.pow(darkness, gamma);

    if (mode === "ink") {
      const max = r > g ? (r > b ? r : b) : g > b ? g : b;
      const min = r < g ? (r < b ? r : b) : g < b ? g : b;
      if (max - min > neutralChroma) continue;
    }

    data[i] = 255 + (inkR - 255) * darkness;
    data[i + 1] = 255 + (inkG - 255) * darkness;
    data[i + 2] = 255 + (inkB - 255) * darkness;
  }
}
