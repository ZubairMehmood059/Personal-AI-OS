export interface CardOriginRect {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  timestamp: number;
}

const ORIGIN_TTL_MS = 1500;
let pendingOrigin: CardOriginRect | null = null;

/** Record the window rect of a tapped card for shared-origin expansion. */
export function setCardTransitionOrigin(origin: Omit<CardOriginRect, 'timestamp'>): void {
  pendingOrigin = {
    ...origin,
    timestamp: Date.now(),
  };
}

/** Consume and clear the pending card origin if it matches `key` and hasn't expired. */
export function consumeCardTransitionOrigin(key: string): CardOriginRect | null {
  if (!pendingOrigin) return null;
  const current = pendingOrigin;
  pendingOrigin = null;
  if (current.key !== key) return null;
  if (Date.now() - current.timestamp > ORIGIN_TTL_MS) return null;
  return current;
}
