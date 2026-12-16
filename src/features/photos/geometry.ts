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
