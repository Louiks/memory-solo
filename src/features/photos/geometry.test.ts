import { centerCropSquare, fitWithin } from './geometry';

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
