import { centerCropSquare, fitWithin, splitGrid } from './geometry';

describe('centerCropSquare', () => {
  it('crops landscape and portrait to a centred square', () => {
    expect(centerCropSquare(400, 300)).toEqual({ x: 50, y: 0, size: 300 });
    expect(centerCropSquare(300, 400)).toEqual({ x: 0, y: 50, size: 300 });
    expect(centerCropSquare(200, 200)).toEqual({ x: 0, y: 0, size: 200 });
  });
});

describe('fitWithin', () => {
  it('downscales to the target and never upscales', () => {
    expect(fitWithin(1000, 384)).toBe(384);
    expect(fitWithin(200, 384)).toBe(200);
  });
});

describe('splitGrid', () => {
  it('splits a sheet into rows*cols cells in reading order', () => {
    const cells = splitGrid(600, 400, 2, 3, 0);
    expect(cells).toHaveLength(6);
    // 200x200 cells, already square
    expect(cells[0]).toEqual({ x: 0, y: 0, size: 200 });
    expect(cells[2]).toEqual({ x: 400, y: 0, size: 200 });
    expect(cells[3]).toEqual({ x: 0, y: 200, size: 200 });
  });
  it('trims a percentage of the cell from every border', () => {
    const [c] = splitGrid(200, 200, 1, 1, 10);
    expect(c).toEqual({ x: 20, y: 20, size: 160 });
  });
  it('centre-crops non-square cells after the trim', () => {
    const [c] = splitGrid(400, 200, 1, 1, 0);
    expect(c).toEqual({ x: 100, y: 0, size: 200 });
  });
  it('rejects invalid grids and clamps the trim', () => {
    expect(splitGrid(100, 100, 0, 3, 0)).toEqual([]);
    expect(splitGrid(100, 100, 2, 2, 80)[0]!.size).toBeGreaterThan(0);
  });
});
