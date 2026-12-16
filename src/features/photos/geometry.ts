export interface SquareRect {
  x: number;
  y: number;
  size: number;
}

/** Largest centred square inside a width x height image. */
export function centerCropSquare(width: number, height: number): SquareRect {
  const size = Math.min(width, height);
  return { x: Math.round((width - size) / 2), y: Math.round((height - size) / 2), size };
}

/** Output edge for a source edge: downscale to `max`, never upscale. */
export function fitWithin(size: number, max: number): number {
  return Math.min(size, max);
}

export const MAX_TRIM_PCT = 40;

/**
 * Splits a sheet into rows x cols cells (reading order, row by row). Each cell is trimmed by `trimPct` percent
 * of its own size on every side (to drop card borders) and then centre-cropped to a square.
 */
export function splitGrid(width: number, height: number, rows: number, cols: number, trimPct: number): SquareRect[] {
  if (!(rows >= 1) || !(cols >= 1) || !Number.isInteger(rows) || !Number.isInteger(cols)) return [];
  const trim = Math.min(MAX_TRIM_PCT, Math.max(0, trimPct)) / 100;
  const cw = width / cols;
  const ch = height / rows;
  const out: SquareRect[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const w = cw * (1 - 2 * trim);
      const h = ch * (1 - 2 * trim);
      const size = Math.max(1, Math.floor(Math.min(w, h)));
      const cx = c * cw + cw / 2;
      const cy = r * ch + ch / 2;
      out.push({ x: Math.round(cx - size / 2), y: Math.round(cy - size / 2), size });
    }
  }
  return out;
}
