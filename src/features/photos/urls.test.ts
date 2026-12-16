import { forgetAllPhotoUrls, forgetPhotoUrl, photoUrl } from './urls';

const photo = (id: number) => ({ id, data: new ArrayBuffer(2), type: 'image/jpeg', createdAt: 0 });

describe('photoUrl', () => {
  let n = 0;
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => `blob:${++n}`);
    URL.revokeObjectURL = vi.fn();
    forgetAllPhotoUrls();
  });

  it('creates one URL per photo id and reuses it', () => {
    const a = photoUrl(photo(1));
    expect(photoUrl(photo(1))).toBe(a);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(photoUrl(photo(2))).not.toBe(a);
  });

  it('revokes and recreates after forget', () => {
    const a = photoUrl(photo(1));
    forgetPhotoUrl(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(a);
    expect(photoUrl(photo(1))).not.toBe(a);
  });
});
