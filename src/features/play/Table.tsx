import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { CardState } from '../../game/reducer';
import { CARD_ASPECT, scatterScrollable, type NormPoint, type ScrollableResult } from '../../game/layout';
import { texts } from '../../texts';
import { useElementSize } from './useElementSize';

interface TableProps {
  cards: CardState[];
  /** Seed for the scatter; change it for a new deal. */
  seed: number;
  onFlip: (cardId: number) => void;
  /** Table is not tappable (computer's turn). */
  locked?: boolean;
  /** Square photo cards instead of portrait cards. */
  square?: boolean;
  /** Computer's turn: scroll every card it flips into view. */
  followFlips?: boolean;
  /** Owner's own card back (object URL); default back when absent. */
  backUrl?: string | null;
}

export function Table({ cards, seed, onFlip, locked = false, square = false, followFlips = false, backUrl = null }: TableProps) {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const count = cards.length;
  const dealKey = `${seed}:${count}`;
  const sizeKey = `${dealKey}:${square}:${size.width}x${size.height}`;
  const [scrollTop, setScrollTop] = useState(0);

  // Derived state: relayout when the table size or the deal changes. The previous layout of the same deal
  // is passed as anchors so cards keep their relative places on resize / rotation of the device.
  const [stored, setStored] = useState<{ sizeKey: string; dealKey: string; result: ScrollableResult } | null>(null);
  if (size.width > 0 && size.height > 0 && stored?.sizeKey !== sizeKey) {
    const anchors: NormPoint[] | undefined =
      stored?.dealKey === dealKey ? stored.result.placements.map((p) => ({ u: p.u, v: p.v })) : undefined;
    const result = scatterScrollable({ count, width: size.width, height: size.height, aspect: square ? 1 : CARD_ASPECT, seed, anchors });
    setStored({ sizeKey, dealKey, result });
  }
  const layout = stored?.dealKey === dealKey ? { result: stored.result } : null;

  // Two face-up cards that were not auto-matched are a mismatch waiting to flip back.
  // Computer's turn: bring each card it turns up into view (jsdom has no scrollIntoView).
  const prevUp = useRef<Set<number>>(new Set());
  useEffect(() => {
    const up = new Set(cards.filter((c) => c.status === 'up').map((c) => c.id));
    if (followFlips) {
      for (const id of up) {
        if (prevUp.current.has(id)) continue;
        ref.current?.querySelector<HTMLElement>(`[data-card-id="${id}"]`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      }
    }
    prevUp.current = up;
  }, [cards, followFlips, ref]);

  const tableHeight = layout?.result.tableHeight ?? size.height;
  const scrollable = tableHeight > size.height + 1;
  const moreBelow = scrollable && tableHeight - size.height - scrollTop > 12;

  const mismatching = cards.filter((c) => c.status === 'up').length >= 2;

  return (
    <div className="tablewrap">
    <div ref={ref} className={`table${backUrl ? ' table--custom-back' : ''}`} style={backUrl ? ({ '--back-image': `url("${backUrl}")` } as CSSProperties) : undefined} role="group" aria-label={texts.tableLabel} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
     <div className="table__field" style={{ height: tableHeight }}>
      {layout &&
        cards.map((card, i) => {
          const p = layout.result.placements[i];
          if (!p) return null;
          const { cardWidth, cardHeight } = layout.result;
          const faceUp = card.status !== 'down';
          const name = card.image ? texts.photoName(card.pairId + 1) : card.symbol;
          const label = card.status === 'matched' ? texts.cardMatched(name) : faceUp ? texts.cardFace(name) : texts.cardBack;
          const cls = cardClassName(card.status, mismatching, card.owner) + (square ? ' card--square' : '');
          // Deal-in: every card starts at the deck (bottom centre of the table) and slides to its spot.
          const dx = size.width / 2 - cardWidth / 2 - p.left;
          const dy = Math.min(size.height, tableHeight) - cardHeight * 1.2 - p.top;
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
              data-card-id={card.id}
              aria-label={label}
              disabled={locked || card.status !== 'down'}
              onClick={() => onFlip(card.id)}
            >
              <span className="card__body">
                <span className="card__inner">
                  <span className="card__back" aria-hidden="true" />
                  <span className="card__face">
                    {faceUp && card.image ? <img className="card__photo" src={card.image} alt="" draggable={false} /> : faceUp ? card.symbol : ''}
                    {card.status === 'matched' && <span className="card__check" aria-hidden="true">✓</span>}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
     </div>
    </div>
    {moreBelow && <div className="table__more" aria-hidden="true" />}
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
