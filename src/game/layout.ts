import { mulberry32 } from './rng';

export interface RotRect {
  /** Center. */
  cx: number;
  cy: number;
  w: number;
  h: number;
  /** Degrees. */
  rotation: number;
}

export interface NormPoint {
  /** Center x / table width, 0..1. */
  u: number;
  /** Center y / table height, 0..1. */
  v: number;
}

export interface ScatterOptions {
  count: number;
  /** Table (visible area) size in px. */
  width: number;
  height: number;
  /** Requested card size in px; shrunk if cards cannot fit. */
  cardWidth: number;
  /** Requested card height; omit to derive it from `aspect` (default CARD_ASPECT, square). */
  cardHeight?: number;
  /** width / height of a card; used when `cardHeight` is omitted (default 1 = square). */
  aspect?: number;
  seed: number;
  /** Min free space between cards, px (default 4). */
  gap?: number;
  /** Min distance from the table edge, px (default 4). */
  margin?: number;
  /** Max |rotation| in degrees (default 15). */
  maxRotation?: number;
  /** Normalized centers from a previous layout; tried first so placement stays stable on resize. */
  anchors?: readonly NormPoint[];
}

export interface Placement extends NormPoint {
  /** Center in px. */
  cx: number;
  cy: number;
  /** Top-left of the UNROTATED card box in px (use with CSS left/top + rotate around center). */
  left: number;
  top: number;
  /** Degrees. */
  rotation: number;
}

export interface ScatterResult {
  placements: Placement[];
  /** Actual (possibly shrunk) card size. */
  cardWidth: number;
  cardHeight: number;
  /** actual size / requested size, 1 when nothing shrunk. */
  scale: number;
}

export const CARD_ASPECT = 1; // width / height: every card is square, like the real ones

function corners(r: RotRect): [number, number][] {
  const a = (r.rotation * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const hw = r.w / 2;
  const hh = r.h / 2;
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([x, y]) => [r.cx + x! * c - y! * s, r.cy + x! * s + y! * c] as [number, number]);
}

/** Exact overlap test of two rotated rectangles (separating axis theorem). Touching counts as not overlapping. */
export function rotatedRectsOverlap(a: RotRect, b: RotRect): boolean {
  const ca = corners(a);
  const cb = corners(b);
  for (const poly of [ca, cb]) {
    for (let i = 0; i < 2; i++) {
      const p1 = poly[i]!;
      const p2 = poly[i + 1]!;
      const nx = -(p2[1] - p1[1]);
      const ny = p2[0] - p1[0];
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const [x, y] of ca) {
        const d = x * nx + y * ny;
        minA = Math.min(minA, d);
        maxA = Math.max(maxA, d);
      }
      for (const [x, y] of cb) {
        const d = x * nx + y * ny;
        minB = Math.min(minB, d);
        maxB = Math.max(maxB, d);
      }
      if (maxA <= minB + 1e-9 || maxB <= minA + 1e-9) return false;
    }
  }
  return true;
}

/** A card size that comfortably fits `count` cards on the table (~40% fill), square, capped. */
export function suggestCardSize(count: number, width: number, height: number, aspect = CARD_ASPECT): { width: number; height: number } {
  const n = Math.max(1, count);
  const h = Math.sqrt((width * height * 0.4) / (n * aspect));
  const cappedH = Math.min(h, 160 / aspect, (width * 0.4) / aspect);
  return { width: Math.round(cappedH * aspect), height: Math.round(cappedH) };
}

const CANDIDATES_PER_CARD = 14;
/** Dense tables (many cards) pack better with less spreading. */
const DENSE_CANDIDATES = 1;
const MAX_TRIES_PER_CARD = 400;
const SHRINK = 0.93;
const DENSE_SHRINK = 0.98;
const MIN_SCALE = 0.15;

type Resolved = Required<Omit<ScatterOptions, 'anchors' | 'aspect' | 'cardHeight'>> & { cardHeight: number; anchors?: readonly NormPoint[] };

function attempt(o: Resolved, cw: number, ch: number): Placement[] | null {
  const rng = mulberry32(o.seed);
  // Rotations come from a separate stream so they never depend on position search or table size.
  const rotRng = mulberry32(o.seed ^ 0x9e3779b9);
  const rotations = Array.from({ length: o.count }, () => (rotRng() * 2 - 1) * o.maxRotation);
  const placed: Placement[] = [];
  const placedRects: RotRect[] = [];

  for (let i = 0; i < o.count; i++) {
    const rotation = rotations[i]!;
    const a = (rotation * Math.PI) / 180;
    const hx = (Math.abs(Math.cos(a)) * cw + Math.abs(Math.sin(a)) * ch) / 2;
    const hy = (Math.abs(Math.sin(a)) * cw + Math.abs(Math.cos(a)) * ch) / 2;
    const minX = o.margin + hx;
    const maxX = o.width - o.margin - hx;
    const minY = o.margin + hy;
    const maxY = o.height - o.margin - hy;
    if (maxX < minX || maxY < minY) return null;

    const rectAt = (cx: number, cy: number): RotRect => ({ cx, cy, w: cw + o.gap, h: ch + o.gap, rotation });
    const fits = (cx: number, cy: number) => {
      const r = rectAt(cx, cy);
      return placedRects.every((p) => !rotatedRectsOverlap(r, p));
    };
    // Mitchell best-candidate: of several valid random spots, take the one farthest from existing cards.
    const score = (cx: number, cy: number) => placed.reduce((m, p) => Math.min(m, Math.hypot(p.cx - cx, p.cy - cy)), Infinity);

    const candidates = o.count > 40 ? DENSE_CANDIDATES : CANDIDATES_PER_CARD;
    let chosen: { cx: number; cy: number } | null = null;
    const anchor = o.anchors?.[i];
    if (anchor) {
      const cx = Math.min(maxX, Math.max(minX, anchor.u * o.width));
      const cy = Math.min(maxY, Math.max(minY, anchor.v * o.height));
      if (fits(cx, cy)) chosen = { cx, cy };
    }
    if (!chosen) {
      let best = -1;
      let valid = 0;
      for (let t = 0; t < MAX_TRIES_PER_CARD && valid < candidates; t++) {
        const cx = minX + rng() * (maxX - minX);
        const cy = minY + rng() * (maxY - minY);
        if (!fits(cx, cy)) continue;
        valid++;
        const sc = score(cx, cy);
        if (sc > best) {
          best = sc;
          chosen = { cx, cy };
        }
      }
    }
    if (!chosen) return null;
    placedRects.push(rectAt(chosen.cx, chosen.cy));
    placed.push({
      cx: chosen.cx,
      cy: chosen.cy,
      left: chosen.cx - cw / 2,
      top: chosen.cy - ch / 2,
      u: chosen.cx / o.width,
      v: chosen.cy / o.height,
      rotation,
    });
  }
  return placed;
}

/**
 * Scatters `count` cards over the table like cards dropped on a real table: random positions, slight random
 * rotation, no overlaps (exact rotated-rect test plus `gap`), fully inside the table. Deterministic per seed.
 * If the requested size cannot fit, the card size is shrunk until it does.
 */
export function scatterLayout(options: ScatterOptions): ScatterResult {
  const { aspect = CARD_ASPECT, ...rest } = options;
  const o: Resolved = { gap: 4, margin: 4, maxRotation: 15, ...rest, cardHeight: options.cardHeight ?? options.cardWidth / aspect };
  if (o.count <= 0) return { placements: [], cardWidth: o.cardWidth, cardHeight: o.cardHeight, scale: 1 };

  let scale = 1;
  for (;;) {
    const cw = o.cardWidth * scale;
    const ch = o.cardHeight * scale;
    const placements = attempt(o, cw, ch);
    if (placements) return { placements, cardWidth: cw, cardHeight: ch, scale };
    scale *= o.count > 40 ? DENSE_SHRINK : SHRINK;
    if (scale < MIN_SCALE * 0.5) {
      // Absurdly small table: give up on gap/margin rather than loop forever.
      o.gap = 0;
      o.margin = 0;
    }
    if (scale < 1e-3) throw new Error('scatterLayout: table too small');
  }
}

/** Smallest card width that is still comfortable to tap on a phone; bigger decks scroll instead of shrinking. */
export const MIN_CARD_WIDTH = 52;

export interface ScrollableResult extends ScatterResult {
  /** Height of the (possibly taller than the viewport) table; equals the viewport height when nothing scrolls. */
  tableHeight: number;
}

export type ScrollableOptions = Omit<ScatterOptions, 'cardWidth' | 'cardHeight'>;

const GROW = 1.06;

/**
 * Like `scatterLayout` with a card size suggested for the viewport, but never shrinks cards below
 * MIN_CARD_WIDTH: instead the table grows taller (width stays the viewport width, so only vertical scrolling).
 * When the cards fit the viewport this is exactly `scatterLayout` (tableHeight === height).
 */
export function scatterScrollable(options: ScrollableOptions): ScrollableResult {
  const aspect = options.aspect ?? CARD_ASPECT;
  const size = suggestCardSize(options.count, options.width, options.height, aspect);
  const base = { ...options, cardWidth: size.width, cardHeight: size.height };
  const plain = scatterLayout(base);
  if (plain.cardWidth >= MIN_CARD_WIDTH || options.count <= 0) return { ...plain, tableHeight: options.height };

  const cw = MIN_CARD_WIDTH;
  const ch = MIN_CARD_WIDTH / aspect;
  // Start from an area estimate (~42% fill) and grow until the scatter fits without shrinking.
  let height = Math.max(options.height, Math.ceil((options.count * cw * ch) / (0.42 * options.width)));
  for (let i = 0; i < 200; i++) {
    const o: Resolved = { gap: 4, margin: 4, maxRotation: 15, ...options, width: options.width, height, cardWidth: cw, cardHeight: ch };
    const placements = attempt(o, cw, ch);
    if (placements) return { placements, cardWidth: cw, cardHeight: ch, scale: 1, tableHeight: height };
    height = Math.ceil(height * GROW);
  }
  throw new Error('scatterScrollable: could not fit the cards');
}
