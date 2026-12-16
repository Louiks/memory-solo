import { useState } from 'react';
import type { CardState } from '../../game/reducer';
import { scatterLayout, suggestCardSize, type NormPoint, type ScatterResult } from '../../game/layout';
import { texts } from '../../texts';
import { useElementSize } from './useElementSize';

interface TableProps {
  cards: CardState[];
  /** Seed for the scatter; change it for a new deal. */
  seed: number;
  onFlip: (cardId: number) => void;
}

export function Table({ cards, seed, onFlip }: TableProps) {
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

  return (
    <div ref={ref} className="table" role="group" aria-label={texts.tableLabel}>
      {layout &&
        cards.map((card, i) => {
          const p = layout.result.placements[i];
          if (!p) return null;
          const { cardWidth, cardHeight } = layout.result;
          const faceUp = card.status !== 'down';
          const label = card.status === 'matched' ? texts.cardMatched(card.symbol) : faceUp ? texts.cardFace(card.symbol) : texts.cardBack;
          return (
            <button
              key={card.id}
              type="button"
              className={`card card--${card.status}`}
              style={{ left: p.left, top: p.top, width: cardWidth, height: cardHeight, transform: `rotate(${p.rotation}deg)`, fontSize: cardWidth * 0.55 }}
              aria-label={label}
              disabled={card.status !== 'down'}
              onClick={() => onFlip(card.id)}
            >
              <span className="card__face">{faceUp ? card.symbol : ''}</span>
            </button>
          );
        })}
    </div>
  );
}
