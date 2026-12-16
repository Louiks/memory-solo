import { useState, type CSSProperties } from 'react';
import type { CardState } from '../../game/reducer';
import { scatterLayout, suggestCardSize, type NormPoint, type ScatterResult } from '../../game/layout';
import { texts } from '../../texts';
import { useElementSize } from './useElementSize';

interface TableProps {
  cards: CardState[];
  /** Seed for the scatter; change it for a new deal. */
  seed: number;
  onFlip: (cardId: number) => void;
  /** Table is not tappable (computer's turn). */
  locked?: boolean;
}

export function Table({ cards, seed, onFlip, locked = false }: TableProps) {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const count = cards.length;
  const dealKey = `${seed}:${count}`;
  const sizeKey = `${dealKey}:${size.width}x${size.height}`;

  // Derived state: relayout when the table size or the deal changes. The previous layout of the same deal
  // is passed as anchors so cards keep their relative places on resize / rotation of the device.
  const [stored, setStored] = useState<{ sizeKey: string; dealKey: string; result: ScatterResult } | null>(null);
  if (size.width > 0 && size.height > 0 && stored?.sizeKey !== sizeKey) {
    const anchors: NormPoint[] | undefined =
      stored?.dealKey === dealKey ? stored.result.placements.map((p) => ({ u: p.u, v: p.v })) : undefined;
    const card = suggestCardSize(count, size.width, size.height);
    const result = scatterLayout({ count, width: size.width, height: size.height, cardWidth: card.width, cardHeight: card.height, seed, anchors });
    setStored({ sizeKey, dealKey, result });
  }
  const layout = stored?.dealKey === dealKey ? { result: stored.result } : null;

  // Two face-up cards that were not auto-matched are a mismatch waiting to flip back.
  const mismatching = cards.filter((c) => c.status === 'up').length >= 2;

  return (
    <div ref={ref} className="table" role="group" aria-label={texts.tableLabel}>
      {layout &&
        cards.map((card, i) => {
          const p = layout.result.placements[i];
          if (!p) return null;
          const { cardWidth, cardHeight } = layout.result;
          const faceUp = card.status !== 'down';
          const label = card.status === 'matched' ? texts.cardMatched(card.symbol) : faceUp ? texts.cardFace(card.symbol) : texts.cardBack;
          const cls = cardClassName(card.status, mismatching, card.owner);
          // Deal-in: every card starts at the deck (bottom centre of the table) and slides to its spot.
          const dx = size.width / 2 - cardWidth / 2 - p.left;
          const dy = size.height - cardHeight * 1.2 - p.top;
          return (
            <button
              key={`${dealKey}:${card.id}`}
              type="button"
              className={cls}
              style={
                {
                  left: p.left,
                  top: p.top,
                  width: cardWidth,
                  height: cardHeight,
                  transform: `rotate(${p.rotation}deg)`,
                  fontSize: cardWidth * 0.55,
                  '--dx': `${dx}px`,
                  '--dy': `${dy}px`,
                  '--i': i,
                } as CSSProperties
              }
              aria-label={label}
              disabled={locked || card.status !== 'down'}
              onClick={() => onFlip(card.id)}
            >
              <span className="card__body">
                <span className="card__inner">
                  <span className="card__back" aria-hidden="true" />
                  <span className="card__face">
                    {faceUp ? card.symbol : ''}
                    {card.status === 'matched' && <span className="card__check" aria-hidden="true">✓</span>}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
    </div>
  );
}

/** Pure: CSS classes of a card for its status (exported for tests). */
export function cardClassName(status: CardState['status'], mismatching: boolean, owner?: 0 | 1): string {
  return [
    'card',
    `card--${status}`,
    status === 'up' && mismatching ? 'card--shake' : '',
    status === 'matched' && owner !== undefined ? `card--owner-${owner}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
