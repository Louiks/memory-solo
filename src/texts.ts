/** All user-visible UI strings (Polish). */
export const texts = {
  appName: 'Memory',
  difficulty: {
    label: 'Poziom',
    latwy: 'Łatwy',
    sredni: 'Średni',
    trudny: 'Trudny',
    mistrz: 'Mistrz',
    ekspert: 'Ekspert',
  },
  hud: {
    moves: 'Ruchy',
    time: 'Czas',
  },
  newGame: 'Nowa gra',
  menu: {
    title: 'Memory',
    subtitle: 'Znajdź wszystkie pary',
    pickLevel: 'Wybierz poziom',
    play: 'Graj',
    pairs: (n: number) => `${n} par`,
    noScore: 'Brak wyniku',
    best: (moves: number | undefined, time: string | undefined) =>
      [moves !== undefined ? `${moves} ruchów` : null, time ?? null].filter(Boolean).join(' · ') || 'Brak wyniku',
    backToMenu: 'Menu',
  },
  sound: {
    turnOn: 'Włącz dźwięk',
    turnOff: 'Wyłącz dźwięk',
  },
  cardBack: 'Zakryta karta',
  cardFace: (symbol: string) => `Karta ${symbol}`,
  cardMatched: (symbol: string) => `Dobrana karta ${symbol}`,
  tableLabel: 'Stół z kartami',
  win: {
    title: 'Brawo!',
    summary: (moves: number, time: string) => `Wszystkie pary odnalezione w ${moves} ruchach, czas ${time}.`,
    playAgain: 'Zagraj ponownie',
    menu: 'Menu',
    newRecord: 'Nowy rekord!',
    movesLabel: 'Ruchy',
    timeLabel: 'Czas',
  },
} as const;
