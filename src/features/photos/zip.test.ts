import { strToU8, zipSync } from 'fflate';
import { extractImagesFromZip, isBackName, isImageName, isZipName, splitBack } from './zip';

describe('zip import', () => {
  it('recognises names', () => {
    expect(isZipName('a.ZIP')).toBe(true);
    expect(isZipName('a.jpg')).toBe(false);
    expect(isImageName('x/01.JPG')).toBe(true);
    expect(isImageName('x/notes.txt')).toBe(false);
  });

  it('extracts only images, in name order, skipping junk and folders', () => {
    const zip = zipSync({
      '02.jpg': new Uint8Array([2]),
      '01.png': new Uint8Array([1]),
      'readme.txt': strToU8('hi'),
      '__MACOSX/._01.png': new Uint8Array([9]),
      'dir/.hidden.jpg': new Uint8Array([8]),
      'dir/03.webp': new Uint8Array([3]),
    });
    const out = extractImagesFromZip(zip);
    expect(out.map((f) => f.name)).toEqual(['01.png', '02.jpg', 'dir/03.webp']);
    expect(out.map((f) => f.type)).toEqual(['image/png', 'image/jpeg', 'image/webp']);
    expect(Array.from(new Uint8Array(out[0]!.data))).toEqual([1]);
  });

  it('returns nothing for a corrupt archive', () => {
    expect(extractImagesFromZip(new Uint8Array([1, 2, 3]))).toEqual([]);
  });

  it('splits the back (tyl / back, any case, any folder) from the cards', () => {
    expect(['tyl.jpg', 'Tyl_karty.PNG', 'BACK.webp', 'dir/back-1.jpg', 'tył.jpg'].every(isBackName)).toBe(true);
    expect(['01.jpg', 'styl.jpg', 'tyl/01.jpg', 'feedback.png'].some(isBackName)).toBe(false);
    const zip = zipSync({ '01.jpg': new Uint8Array([1]), '02.jpg': new Uint8Array([2]), 'Tyl.JPG': new Uint8Array([9]), 'back2.png': new Uint8Array([8]) });
    const { back, cards } = splitBack(extractImagesFromZip(zip));
    expect(back?.name).toBe('Tyl.JPG');
    expect(cards.map((c) => c.name)).toEqual(['01.jpg', '02.jpg']);
    expect(splitBack(extractImagesFromZip(zipSync({ '01.jpg': new Uint8Array([1]) }))).back).toBeNull();
  });
});
