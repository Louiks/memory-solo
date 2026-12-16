import { notesFor, Sfx } from './sfx';

function fakeCtx() {
  const created: string[] = [];
  const param = () => ({ setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const node = () => ({ connect: (n: unknown) => n });
  class Ctx {
    state = 'suspended';
    currentTime = 0;
    destination = {};
    resume = vi.fn(() => { this.state = 'running'; return Promise.resolve(); });
    createOscillator() { created.push('osc'); return { ...node(), frequency: param(), type: '', start: vi.fn(), stop: vi.fn() }; }
    createGain() { return { ...node(), gain: param() }; }
  }
  return { Ctx: Ctx as unknown as typeof AudioContext, created };
}

describe('Sfx', () => {
  it('does nothing before unlock, then plays and resumes', () => {
    const { Ctx, created } = fakeCtx();
    const s = new Sfx(Ctx);
    s.play('flip');
    expect(created).toHaveLength(0);
    s.unlock();
    s.play('match');
    expect(created).toHaveLength(notesFor('match').length);
  });
  it('has a recipe for every event and is safe without WebAudio', () => {
    for (const e of ['flip', 'match', 'mismatch', 'win'] as const) expect(notesFor(e).length).toBeGreaterThan(0);
    const s = new Sfx(undefined);
    expect(() => { s.unlock(); s.play('win'); }).not.toThrow();
  });
});
