export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface SlotRender {
  slot: number;
  alpha: number;
}

export const DEFAULT_COLOR: RgbColor = { r: 255, g: 215, b: 0 };
export const CHUNKS = 10;
export const CHARS_PER_CHUNK = 3;
const MAX_OPACITY = 0.65;

export const clamp = (n: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, n));

export function parseColor(input: string, fallback: RgbColor = DEFAULT_COLOR): RgbColor {
  const s = input.trim();

  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}(?:[0-9a-f]{2})?)$/i.exec(s)?.[1];
  if (hex) {
    const [r, g, b] =
      hex.length === 3
        ? [0, 1, 2].map((i) => parseInt(hex[i] + hex[i], 16))
        : [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return { r, g, b };
  }

  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(s);
  if (rgb) {
    return {
      r: clamp(Math.round(Number(rgb[1])), 0, 255),
      g: clamp(Math.round(Number(rgb[2])), 0, 255),
      b: clamp(Math.round(Number(rgb[3])), 0, 255),
    };
  }

  return fallback;
}

export const formatRgba = ({ r, g, b }: RgbColor, alpha: number): string =>
  `rgba(${r}, ${g}, ${b}, ${alpha})`;

export function computeSlotMargin(slot: number): string {
  const offset = slot * CHARS_PER_CHUNK;
  return `0 -${offset + CHARS_PER_CHUNK}ch 0 ${offset}ch`;
}

export function computeSlotFrame(progress: number): SlotRender[] {
  const temporal = 1 - clamp(progress, 0, 1);
  if (temporal <= 0) return [];

  const factor = MAX_OPACITY * Math.pow(temporal, 1.4);
  const slots: SlotRender[] = [];
  for (let slot = 0; slot < CHUNKS; slot++) {
    const alpha = Number((factor * Math.pow(1 - slot / CHUNKS, 1.5)).toFixed(4));
    if (alpha >= 0.005) slots.push({ slot, alpha });
  }
  return slots;
}
