import { render, screen } from '@testing-library/react';
import { WinOverlay } from './WinOverlay';

const noop = () => {};

describe('WinOverlay', () => {
  it.each([
    ['win', [4, 2], 'Wygrałeś!'],
    ['loss', [2, 4], 'Przegrałeś'],
    ['draw', [3, 3], 'Remis'],
  ] as const)('versus %s', (outcome, pairs, title) => {
    render(<WinOverlay moves={9} time="0:10" isRecord missed={2} versus={{ outcome, pairs: [...pairs] }} onAgain={noop} onMenu={noop} />);
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByText(`Wynik: Ty ${pairs[0]} : ${pairs[1]} Komputer.`)).toBeInTheDocument();
    expect(screen.queryByText('Nowy rekord!')).toBeNull();
  });
  it('solo keeps the original title and record', () => {
    render(<WinOverlay moves={9} time="0:10" isRecord missed={0} onAgain={noop} onMenu={noop} />);
    expect(screen.getByRole('heading', { name: 'Brawo!' })).toBeInTheDocument();
    expect(screen.getByText('Nowy rekord!')).toBeInTheDocument();
  });

  it('shows the missed pairs count', () => {
    render(<WinOverlay moves={9} time="0:10" isRecord={false} missed={3} onAgain={noop} onMenu={noop} />);
    expect(screen.getByText('Przeoczone pary: 3')).toBeInTheDocument();
  });

  it('shows the remembered cards max in versus only', () => {
    const { unmount } = render(<WinOverlay moves={9} time="0:10" isRecord={false} missed={0} known={4} versus={{ outcome: 'win', pairs: [3, 1] }} onAgain={noop} onMenu={noop} />);
    expect(screen.getByText(/Komputer pamiętał najwięcej: 4 kart/)).toBeInTheDocument();
    unmount();
    render(<WinOverlay moves={9} time="0:10" isRecord={false} missed={0} known={4} onAgain={noop} onMenu={noop} />);
    expect(screen.queryByText(/Komputer pamiętał/)).toBeNull();
  });
});
