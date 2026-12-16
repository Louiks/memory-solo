import { MIN_CARD_WIDTH, rotatedRectsOverlap, scatterLayout, scatterScrollable, suggestCardSize, type ScatterOptions, type ScatterResult } from './layout';
import { DIFFICULTIES } from './types';

const TABLES = [
  { name: '360x640', width: 360, height: 640 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '375x740', width: 375, height: 740 },
];

function opts(pairs: number, t: { width: number; height: number }, seed = 1): ScatterOptions {
  const count = pairs * 2;
  const size = suggestCardSize(count, t.width, t.height);
  return { count, width: t.width, height: t.height, cardWidth: size.width, cardHeight: size.height, seed };
}

describe('rotatedRectsOverlap', () => {
  const r = (cx: number, cy: number, rot = 0) => ({ cx, cy, w: 40, h: 60, rotation: rot });
  it('detects overlap and separation', () => {
    expect(rotatedRectsOverlap(r(0, 0), r(10, 10))).toBe(true);
    expect(rotatedRectsOverlap(r(0, 0), r(100, 0))).toBe(false);
    expect(rotatedRectsOverlap(r(0, 0), r(41, 0))).toBe(false);
    expect(rotatedRectsOverlap(r(0, 0), r(39, 0))).toBe(true);
  });
  it('accounts for rotation (90deg turn widens the footprint)', () => {
    expect(rotatedRectsOverlap(r(0, 0, 90), r(45, 0))).toBe(true);
    expect(rotatedRectsOverlap(r(0, 0, 0), r(45, 0, 0))).toBe(false);
  });
});

describe.each(TABLES)('scatterLayout on $name', (table) => {
  describe.each(DIFFICULTIES)('$id ($pairs pairs)', ({ pairs }) => {
    const o = opts(pairs, table);
    const res = scatterLayout(o);
    const gap = o.gap ?? 4;

    it('returns one placement per card', () => {
      expect(res.placements).toHaveLength(pairs * 2);
    });

    it('keeps rotations slight and non-trivial', () => {
      const rots = res.placements.map((p) => p.rotation);
      expect(rots.every((r) => Math.abs(r) <= 15 + 1e-9)).toBe(true);
      expect(rots.some((r) => Math.abs(r) > 1)).toBe(true);
    });

    it('keeps every rotated card fully inside the table', () => {
      for (const p of res.placements) {
        const a = (p.rotation * Math.PI) / 180;
        const hx = (Math.abs(Math.cos(a)) * res.cardWidth + Math.abs(Math.sin(a)) * res.cardHeight) / 2;
        const hy = (Math.abs(Math.sin(a)) * res.cardWidth + Math.abs(Math.cos(a)) * res.cardHeight) / 2;
        expect(p.cx - hx).toBeGreaterThanOrEqual(-1e-6);
        expect(p.cy - hy).toBeGreaterThanOrEqual(-1e-6);
        expect(p.cx + hx).toBeLessThanOrEqual(table.width + 1e-6);
        expect(p.cy + hy).toBeLessThanOrEqual(table.height + 1e-6);
      }
    });

    it('has no overlapping cards (gap respected)', () => {
      const rects = res.placements.map((p) => ({ cx: p.cx, cy: p.cy, w: res.cardWidth + gap, h: res.cardHeight + gap, rotation: p.rotation }));
      for (let i = 0; i < rects.length; i++)
        for (let j = i + 1; j < rects.length; j++)
          expect(rotatedRectsOverlap(rects[i]!, rects[j]!), `cards ${i} and ${j}`).toBe(false);
    });

    it('is deterministic per seed and differs between seeds', () => {
      expect(scatterLayout(o)).toEqual(res);
      expect(scatterLayout({ ...o, seed: 2 }).placements).not.toEqual(res.placements);
    });

    it('is not a grid (many distinct row and column positions)', () => {
      const xs = new Set(res.placements.map((p) => Math.round(p.cx / 3)));
      const ys = new Set(res.placements.map((p) => Math.round(p.cy / 3)));
      expect(xs.size).toBeGreaterThan(Math.min(pairs * 2, 8) * 0.8);
      expect(ys.size).toBeGreaterThan(Math.min(pairs * 2, 8) * 0.8);
    });
  });
});

describe('scatterLayout fallback and stability', () => {
  it('shrinks cards when the requested size cannot fit', () => {
    const res = scatterLayout({ count: 30, width: 360, height: 640, cardWidth: 120, cardHeight: 170, seed: 3 });
    expect(res.scale).toBeLessThan(1);
    expect(res.cardWidth).toBeLessThan(120);
    expect(res.placements).toHaveLength(30);
    const gap = 4;
    const rects = res.placements.map((p) => ({ cx: p.cx, cy: p.cy, w: res.cardWidth + gap, h: res.cardHeight + gap, rotation: p.rotation }));
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) expect(rotatedRectsOverlap(rects[i]!, rects[j]!)).toBe(false);
  });

  it('does not shrink when it fits', () => {
    expect(scatterLayout({ count: 4, width: 360, height: 640, cardWidth: 60, cardHeight: 84, seed: 1 }).scale).toBe(1);
  });

  it('keeps relative placement stable across a resize when anchors are passed', () => {
    const a = scatterLayout(opts(8, { width: 360, height: 640 }));
    const t2 = { width: 400, height: 700 };
    const o2 = opts(8, t2);
    const b = scatterLayout({ ...o2, anchors: a.placements.map((p) => ({ u: p.u, v: p.v })) });
    const c = scatterLayout(o2);
    const dist = (r: typeof a, ref: typeof a) =>
      r.placements.reduce((s, p, i) => s + Math.hypot(p.u - ref.placements[i]!.u, p.v - ref.placements[i]!.v), 0);
    expect(dist(b, a)).toBeLessThan(dist(c, a));
    expect(b.placements.map((p) => p.rotation)).toEqual(a.placements.map((p) => p.rotation));
  });

  it('works for degenerate input', () => {
    expect(scatterLayout({ count: 0, width: 300, height: 300, cardWidth: 50, cardHeight: 70, seed: 1 }).placements).toEqual([]);
  });
});

describe('suggestCardSize', () => {
  it('returns square cards scaled to the table, capped', () => {
    const s = suggestCardSize(12, 360, 640);
    expect(s.height).toBe(s.width);
    expect(suggestCardSize(4, 2000, 2000).width).toBeLessThanOrEqual(160);
  });
});

describe('35 pairs (ekspert) card size', () => {
  // Not the ~40px wished for: 70 non-overlapping rotated cards cannot be packed larger on a phone table.
  it.each([
    { width: 360, height: 640, min: 26 },
    { width: 375, height: 740, min: 30 },
    { width: 768, height: 1024, min: 50 },
  ])('keeps cards >= $min px wide on $width x $height', ({ min, ...t }) => {
    const res = scatterLayout(opts(35, t));
    expect(res.placements).toHaveLength(70);
    expect(res.cardWidth).toBeGreaterThanOrEqual(min);
  });
});

describe('square cards (aspect 1)', () => {
  it('suggestCardSize defaults to square and still honours an explicit aspect', () => {
    const sq = suggestCardSize(24, 360, 640, 1);
    expect(sq.width).toBe(sq.height);
    expect(suggestCardSize(24, 360, 640)).toEqual(sq);
    const portrait = suggestCardSize(24, 360, 640, 0.72);
    expect(portrait.height).toBeGreaterThan(portrait.width);
  });
  it('scatterLayout derives a square card from `aspect` and still never overlaps or leaves the table', () => {
    for (const pairs of [4, 12, 18]) {
      const size = suggestCardSize(pairs * 2, 360, 640, 1);
      const r = scatterLayout({ count: pairs * 2, width: 360, height: 640, cardWidth: size.width, aspect: 1, seed: 3 });
      expect(r.cardHeight).toBeCloseTo(r.cardWidth, 6);
      const rects = r.placements.map((p) => ({ cx: p.cx, cy: p.cy, w: r.cardWidth, h: r.cardHeight, rotation: p.rotation }));
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) expect(rotatedRectsOverlap(rects[i]!, rects[j]!)).toBe(false);
      }
    }
  });
  it('is square when aspect is omitted', () => {
    const a = scatterLayout({ count: 16, width: 360, height: 640, cardWidth: 60, seed: 5 });
    const b = scatterLayout({ count: 16, width: 360, height: 640, cardWidth: 60, aspect: 1, seed: 5 });
    expect(b).toEqual(a);
    expect(a.cardHeight).toBeCloseTo(a.cardWidth, 6);
  });
});

describe('scatterScrollable (tall table for big decks)', () => {
  const noOverlap = (r: ScatterResult) => {
    const rects = r.placements.map((p) => ({ cx: p.cx, cy: p.cy, w: r.cardWidth, h: r.cardHeight, rotation: p.rotation }));
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(rotatedRectsOverlap(rects[i]!, rects[j]!)).toBe(false);
  };

  it('grows the table for Ekspert (35 pairs) at 375x740 and keeps the minimum card width', () => {
    const r = scatterScrollable({ count: 70, width: 375, height: 740, seed: 1 });
    expect(r.tableHeight).toBeGreaterThan(740);
    expect(r.cardWidth).toBeGreaterThanOrEqual(MIN_CARD_WIDTH);
    expect(r.placements).toHaveLength(70);
    noOverlap(r);
    for (const p of r.placements) {
      expect(p.cx).toBeGreaterThanOrEqual(0);
      expect(p.cx).toBeLessThanOrEqual(375);
      expect(p.cy).toBeGreaterThan(0);
      expect(p.cy).toBeLessThan(r.tableHeight);
    }
  });

  it('keeps the small levels (6, 8, 10 pairs) on the viewport (no scroll) and unchanged', () => {
    for (const pairs of [6, 8, 10]) {
      const plain = scatterLayout(opts(pairs, TABLES[2]!, 4));
      const r = scatterScrollable({ count: pairs * 2, width: 375, height: 740, seed: 4 });
      expect(r.tableHeight).toBe(740);
      expect(r.placements).toEqual(plain.placements);
      expect(r.cardWidth).toBe(plain.cardWidth);
    }
  });

  it('works for square photo cards (36 pairs) and keeps anchors stable when the table grows', () => {
    const a = scatterScrollable({ count: 72, width: 375, height: 740, aspect: 1, seed: 2 });
    expect(a.cardWidth).toBeGreaterThanOrEqual(MIN_CARD_WIDTH);
    expect(a.cardHeight).toBeCloseTo(a.cardWidth, 6);
    noOverlap(a);
    const b = scatterScrollable({ count: 72, width: 375, height: 740, aspect: 1, seed: 2, anchors: a.placements });
    expect(b.tableHeight).toBe(a.tableHeight);
    expect(b.placements.map((p) => [p.u, p.v])).toEqual(a.placements.map((p) => [p.u, p.v]));
  });
});
