import { render, screen } from '@testing-library/react';
import { WinOverlay } from './WinOverlay';

const noop = () => {};

describe('WinOverlay', () => {
  it.each([
    ['win', [4, 2], 'Wygrałeś!'],
    ['loss', [2, 4], 'Przegrałeś'],
    ['draw', [3, 3], 'Remis'],
  ] as const)('versus %s', (outcome, pairs, title) => {
    render(<WinOverlay moves={9} time="0:10" isRecord versus={{ outcome, pairs: [...pairs] }} onAgain={noop} onMenu={noop} />);
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByText(`Wynik: Ty ${pairs[0]} : ${pairs[1]} Komputer.`)).toBeInTheDocument();
    expect(screen.queryByText('Nowy rekord!')).toBeNull();
  });
  it('solo keeps the original title and record', () => {
    render(<WinOverlay moves={9} time="0:10" isRecord onAgain={noop} onMenu={noop} />);
    expect(screen.getByRole('heading', { name: 'Brawo!' })).toBeInTheDocument();
    expect(screen.getByText('Nowy rekord!')).toBeInTheDocument();
  });
});
