/** Small colour helpers used to derive card/avatar gradients from category colours. */

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const value = hex.trim().replace(/^#/, "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((c) => c + c)
          .join("")
      : value;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: Number.parseInt(full.slice(0, 2), 16),
    g: Number.parseInt(full.slice(2, 4), 16),
    b: Number.parseInt(full.slice(4, 6), 16),
  };
}

/** Linearly blends `hex` towards black (`amount < 0`) or white (`amount > 0`). */
export function shade(hex: string, amount: number): string {
  const rgb = hexToRgb(hex) ?? { r: 100, g: 116, b: 139 };
  const target = amount < 0 ? 0 : 255;
  const t = Math.abs(amount);
  const channel = (c: number) => Math.round(c + (target - c) * t);
  const to = (n: number) => channel(n).toString(16).padStart(2, "0");
  return `#${to(rgb.r)}${to(rgb.g)}${to(rgb.b)}`;
}

/** Picks white or near-black text depending on the background luminance. */
export function readableOn(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return "#ffffff";
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.62 ? "#0f172a" : "#ffffff";
}

const FALLBACK_PALETTE = [
  "#0d9488",
  "#6366f1",
  "#0ea5e9",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#10b981",
  "#ec4899",
];

/** Deterministic accent colour for anything that has no explicit colour. */
export function colorFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length];
}

/** Two-stop gradient used for generated initial-based icons. */
export function gradientFor(base: string | null | undefined, seed: string): string {
  const color = base && hexToRgb(base) ? base : colorFor(seed);
  return `linear-gradient(135deg, ${shade(color, -0.28)} 0%, ${color} 55%, ${shade(color, 0.22)} 100%)`;
}
