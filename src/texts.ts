/** All user-visible UI strings (Polish). */
export const texts = {
  appName: 'Memory',
  difficulty: {
    label: 'Poziom',
    latwy: 'Łatwy',
    sredni: 'Średni',
    trudny: 'Trudny',
    mistrz: 'Mistrz',
  },
  hud: {
    moves: 'Ruchy',
    time: 'Czas',
  },
  newGame: 'Nowa gra',
  cardBack: 'Zakryta karta',
  cardFace: (symbol: string) => `Karta ${symbol}`,
  cardMatched: (symbol: string) => `Dobrana karta ${symbol}`,
  tableLabel: 'Stół z kartami',
  win: {
    title: 'Brawo!',
    summary: (moves: number, time: string) => `Wszystkie pary odnalezione w ${moves} ruchach, czas ${time}.`,
    playAgain: 'Zagraj ponownie',
  },
} as const;
