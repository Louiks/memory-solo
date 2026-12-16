import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlayScreen } from './PlayScreen';
import { createDeck } from '../../game/deck';

class RO {
  constructor(private cb: () => void) {}
  observe() { this.cb(); }
  disconnect() {}
  unobserve() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', RO);
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 360 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 560 });
});
afterEach(() => vi.unstubAllGlobals());

describe('PlayScreen', () => {
  it('renders 12 face-down cards for the default level and flips one on tap', async () => {
    render(<PlayScreen />);
    const cards = screen.getAllByRole('button', { name: 'Zakryta karta' });
    expect(cards).toHaveLength(12);
    await userEvent.click(cards[0]!);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(11);
    expect(screen.getByText(/Ruchy 0/)).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Przeoczone pary: 0' })).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: /Komputer pamięta karty/ })).toBeNull();
  });
});

describe('PlayScreen versus mode', () => {
  const SEED = Math.floor(0.1 * 2 ** 32);
  const deck = createDeck(6, SEED);
  const idsOf = (pairId: number) => deck.filter((c) => c.pairId === pairId).map((c) => c.id);
  const cardButtons = () => screen.getAllByRole('button', { name: /^(Zakryta karta|Karta |Dobrana karta )/ });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows the remembered cards chip at 0 in versus', () => {
    render(<PlayScreen initialVersus />);
    expect(screen.getByRole('status', { name: 'Komputer pamięta karty: 0' })).toBeInTheDocument();
  });

  const setup = () => ({ click: async (el: HTMLElement) => void act(() => fireEvent.click(el)) });
  const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  /** The human flips two different pairs: mismatch, the turn passes to the computer. */
  async function humanMismatch(user: ReturnType<typeof setup>) {
    const [a, b] = [idsOf(0)[0]!, idsOf(1)[0]!];
    await user.click(cardButtons()[a]!);
    await user.click(cardButtons()[b]!);
  }

  it('shows both scores with the human active first', () => {
    render(<PlayScreen initialVersus />);
    expect(screen.getByRole('status', { name: 'Ty 0 : 0 Komputer' })).toBeInTheDocument();
    expect(screen.getByText('Ty 0')).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('status', { name: 'Ty 0 : 0 Komputer' })).toHaveClass('hud__pill');
    expect(screen.getByRole('status', { name: 'Ty 0 : 0 Komputer' })).toHaveAttribute('data-turn', '0');
    expect(screen.getByText('0', { selector: '.hud__player--bot' })).not.toHaveAttribute('aria-current');
  });

  it('locks the table on the computer turn and the computer flips with delays', async () => {
    const user = setup();
    render(<PlayScreen initialVersus />);
    await humanMismatch(user);
    expect(screen.getByText('0', { selector: '.hud__player--bot' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('status', { name: /Ty 0 : 0/ })).toHaveAttribute('data-turn', '1');
    advance(900); // mismatch delay, cards flip back
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(12);
    expect(cardButtons().every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    advance(699);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(12);
    advance(1);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(11);
    advance(700);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' }).length).toBeLessThanOrEqual(10);
  });

  it('ignores human taps while the computer is playing', async () => {
    const user = setup();
    render(<PlayScreen initialVersus />);
    await humanMismatch(user);
    advance(900);
    const target = cardButtons()[idsOf(2)[0]!]!;
    await user.click(target);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(12);
  });

  it('plays the computer through to a result and returns the turn to the human', async () => {
    const user = setup();
    render(<PlayScreen initialVersus />);
    await humanMismatch(user);
    for (let i = 0; i < 400 && !screen.queryByRole('dialog'); i++) {
      advance(700);
      const you = screen.queryByText(/^Ty \d+$/);
      if (you?.getAttribute('aria-current') === 'true' && !screen.queryByRole('dialog')) break;
    }
    expect(screen.getByText(/^Ty \d+$/)).toHaveAttribute('aria-current', 'true');
  });

  it('chip does not count the cards of the computer\'s lucky first-sight pair', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1125); // with this deck the computer's first two (unseen) flips match
    const luckyDeck = createDeck(6, Math.floor(0.1125 * 2 ** 32));
    const luckyIds = (pairId: number) => luckyDeck.filter((c) => c.pairId === pairId).map((c) => c.id);
    const user = setup();
    render(<PlayScreen initialVersus />);
    await user.click(cardButtons()[luckyIds(0)[0]!]!);
    await user.click(cardButtons()[luckyIds(1)[0]!]!);
    const chip = () => screen.getByRole('status', { name: /^Komputer pamięta karty/ }).getAttribute('aria-label');
    advance(1000); // mismatch flips back
    expect(chip()).toBe('Komputer pamięta karty: 2');
    advance(700); // computer flips an unseen card
    expect(chip()).toBe('Komputer pamięta karty: 3');
    advance(700); // its partner: a lucky pair
    expect(screen.getByText('1', { selector: '.hud__player--bot' })).toBeInTheDocument();
    expect(chip()).toBe('Komputer pamięta karty: 2');
  });

  it('clears the bot timers when the screen unmounts mid computer turn', async () => {
    const user = setup();
    const { unmount } = render(<PlayScreen initialVersus />);
    await humanMismatch(user);
    advance(900);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    // jsdom's own focus-fixup frame timer (16 ms, scheduled when the focused button leaves the DOM) runs on the faked
    // setTimeout too and is still pending here. Flush it (shorter than every game timer: 250/700/900 ms), then only
    // the game's own timers could be left.
    advance(50);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('restart mid computer turn cancels it and hands the move back to the human', async () => {
    const user = setup();
    render(<PlayScreen initialVersus />);
    await humanMismatch(user);
    advance(900);
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('button', { name: 'Rozdaj ponownie' }));
    expect(screen.getByText('Ty 0')).toHaveAttribute('aria-current', 'true');
    advance(5000);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(12);
    await user.click(cardButtons()[0]!);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(11);
  });

  it('leaving for the menu mid computer turn stops the computer', async () => {
    const user = setup();
    const onMenu = vi.fn();
    const { unmount } = render(<PlayScreen initialVersus onMenu={onMenu} />);
    await humanMismatch(user);
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('button', { name: 'Menu główne' }));
    expect(onMenu).toHaveBeenCalled();
    unmount();
    // jsdom's own focus-fixup frame timer (16 ms, scheduled when the focused button leaves the DOM) runs on the faked
    // setTimeout too and is still pending here. Flush it (shorter than every game timer: 250/700/900 ms), then only
    // the game's own timers could be left.
    advance(50);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('human sweep wins: overlay with score, tally saved, no solo record', async () => {
    localStorage.clear();
    const user = setup();
    render(<PlayScreen initialVersus />);
    for (let p = 0; p < 6; p++) for (const id of idsOf(p)) await user.click(cardButtons()[id]!);
    expect(screen.getByRole('dialog', { name: 'Wygrałeś!' })).toHaveTextContent('Wynik: Ty 6 : 0 Komputer.');
    expect(JSON.parse(localStorage.getItem('memory.tally.v1')!).tally.latwy).toEqual({ win: 1, loss: 0, draw: 0 });
    expect(localStorage.getItem('memory.scores.v1')).toBeNull();
  });
});

describe('PlayScreen photo level', () => {
  it('deals the photos as square image cards and labels the HUD', async () => {
    const photos = Array.from({ length: 4 }, (_, i) => ({ id: i + 1, url: `blob:${i + 1}` }));
    render(<PlayScreen photos={{ pairs: 4, photos }} />);
    expect(screen.getByText('Łatwy')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(8);
  });
});

describe('PlayScreen game menu', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(1_000_000);
  });
  afterEach(() => vi.useRealTimers());
  const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const click = (el: HTMLElement) => act(() => void fireEvent.click(el));

  it('one Menu button replaces the old icon and opens an overlay with three options', () => {
    render(<PlayScreen onMenu={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Nowa gra' })).toBeNull();
    expect(screen.queryByText('↻')).toBeNull();
    click(screen.getByRole('button', { name: 'Menu' }));
    const d = screen.getByRole('dialog', { name: 'Menu gry' });
    expect(d).toHaveTextContent('Wznów grę');
    expect(d).toHaveTextContent('Rozdaj ponownie');
    expect(d).toHaveTextContent('Menu główne');
    click(screen.getByRole('button', { name: 'Wznów grę' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('pauses the clock while open and does not count the paused time', () => {
    render(<PlayScreen />);
    click(screen.getAllByRole('button', { name: 'Zakryta karta' })[0]!);
    advance(3000);
    expect(screen.getByLabelText('Czas: 0:03')).toBeInTheDocument();
    click(screen.getByRole('button', { name: 'Menu' }));
    advance(60_000);
    click(screen.getByRole('button', { name: 'Wznów grę' }));
    advance(1000);
    expect(screen.getByLabelText('Czas: 0:04')).toBeInTheDocument();
  });

  it('pauses the computer in versus and resumes it afterwards', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const deck = createDeck(6, Math.floor(0.1 * 2 ** 32));
    const ids = (p: number) => deck.filter((c) => c.pairId === p).map((c) => c.id);
    render(<PlayScreen initialVersus />);
    const cards = () => screen.getAllByRole('button', { name: /^(Zakryta karta|Karta |Dobrana karta )/ });
    click(cards()[ids(0)[0]!]!);
    click(cards()[ids(1)[0]!]!);
    advance(900);
    click(screen.getByRole('button', { name: 'Menu' }));
    advance(10_000);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(12);
    click(screen.getByRole('button', { name: 'Wznów grę' }));
    advance(700);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(11);
    vi.restoreAllMocks();
  });

  it('Rozdaj ponownie deals a new game of the same level and closes the overlay', () => {
    render(<PlayScreen initialDifficulty="sredni" />);
    click(screen.getAllByRole('button', { name: 'Zakryta karta' })[0]!);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(15);
    click(screen.getByRole('button', { name: 'Menu' }));
    click(screen.getByRole('button', { name: 'Rozdaj ponownie' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(16);
    expect(screen.getByText('Średni')).toBeInTheDocument();
    expect(screen.getByText(/Ruchy 0/)).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Przeoczone pary: 0' })).toBeInTheDocument();
  });
});

describe('PlayScreen computer sweep skip', () => {
  const SEED = Math.floor(0.1 * 2 ** 32);
  const deck = createDeck(6, SEED);
  const idsOf = (pairId: number) => deck.filter((c) => c.pairId === pairId).map((c) => c.id);
  const cardButtons = () => screen.getAllByRole('button', { name: /^(Zakryta karta|Karta |Dobrana karta )/ });
  const skip = () => screen.queryByRole('button', { name: 'Komputer zbierze resztę – pomiń' });
  const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const click = (el: HTMLElement) => act(() => void fireEvent.click(el));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** Human: a mismatch each turn on two face-down cards, until the pill shows (it can only show on the computer's turn). */
  function playUntilSkip() {
    for (let i = 0; i < 300 && !skip(); i++) {
      const bot = screen.getByRole('status', { name: /Ty \d+ : \d+ Komputer/ });
      if (bot.getAttribute('data-turn') === '0') {
        const down = screen.getAllByRole('button', { name: 'Zakryta karta' });
        click(down[0]!);
        click(down[1]!);
      }
      advance(350);
    }
  }

  it('is not shown in solo or on a fresh versus game', () => {
    const { unmount } = render(<PlayScreen initialVersus />);
    expect(skip()).toBeNull();
    unmount();
    render(<PlayScreen />);
    expect(skip()).toBeNull();
  });

  it('appears only on the computer turn once it can no longer fail, and a click ends the game with the right score', () => {
    render(<PlayScreen initialVersus />);
    const [a, b] = [idsOf(0)[0]!, idsOf(1)[0]!];
    click(cardButtons()[a]!);
    click(cardButtons()[b]!);
    expect(skip()).toBeNull(); // 4 pairs still entirely unseen
    playUntilSkip();
    const pill = skip();
    expect(pill).not.toBeNull();
    expect(pill).toHaveTextContent('⏩ Pomiń');
    expect(pill).toHaveAttribute('title', 'Komputer zbierze resztę – pomiń');
    expect(screen.getByRole('status', { name: /Ty \d+ : \d+ Komputer/ })).toHaveAttribute('data-turn', '1');
    const before = screen.getByRole('status', { name: /Ty \d+ : \d+ Komputer/ }).getAttribute('aria-label')!;
    const [you, bot] = before.match(/\d+/g)!.map(Number) as [number, number];
    click(pill!);
    expect(skip()).toBeNull();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(`Wynik: Ty ${you} : ${6 - you} Komputer.`);
    expect(6 - you).toBeGreaterThanOrEqual(bot);
    expect(vi.getTimerCount()).toBeLessThanOrEqual(1); // no bot / mismatch timers left
  });
});
