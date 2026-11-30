import { type PillDateItemState } from '@cujuju/solidjs-pill-date-picker';

/**
 * A realistic expiration ladder off the REAL today, so the DTEs are live: four weeklies, four
 * monthlies, one LEAPS — the shape of an actual chain.
 */
function iso(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const FRIDAY = 5;

function nextFridays(from: Date, count: number): string[] {
  const out: string[] = [];
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  // Step to the next Friday (or today, if today IS Friday — a 0-DTE entry is a real thing
  // and the ramp should paint it as such).
  d.setDate(d.getDate() + ((FRIDAY - d.getDay() + 7) % 7));
  for (let i = 0; i < count; i++) {
    out.push(iso(d));
    d.setDate(d.getDate() + 7);
  }
  return out;
}

/** Third Friday of a month — the standard US equity/index monthly expiration. */
function thirdFriday(year: number, month: number): Date {
  const first = new Date(year, month, 1);
  const firstFriday = 1 + ((FRIDAY - first.getDay() + 7) % 7);
  return new Date(year, month, firstFriday + 14);
}

export interface Expiry {
  date: string;
  kind: 'weekly' | 'monthly' | 'leaps';
  /** Caller payload — proves the object form round-trips through onChange untouched. */
  oi: number;
}

function buildLadder(now: Date): Expiry[] {
  const weeklies: Expiry[] = nextFridays(now, 4).map((date, i) => ({
    date,
    kind: 'weekly',
    oi: 4_000 + i * 1_700,
  }));
  const monthlies: Expiry[] = [];
  for (let i = 1; i <= 4; i++) {
    const d = thirdFriday(now.getFullYear(), now.getMonth() + i);
    monthlies.push({ date: iso(d), kind: 'monthly', oi: 40_000 + i * 9_000 });
  }
  const leaps: Expiry = {
    date: iso(thirdFriday(now.getFullYear() + 1, 0)),
    kind: 'leaps',
    oi: 121_000,
  };
  // De-dup: a weekly Friday that IS the third Friday is the same contract, listed once.
  const seen = new Set<string>();
  return [...weeklies, ...monthlies, leaps].filter((e) => {
    if (seen.has(e.date)) return false;
    seen.add(e.date);
    return true;
  });
}

export const LADDER = buildLadder(new Date());
export const DATES = LADDER.map((e) => e.date);

/**
 * A real chain's strike grid COARSENS with time, so a leg held at 152 sits on a rung up front,
 * between rungs later, and unlisted past the last month.
 */
export const HELD_STRIKE = 152;

function gridStep(dte: number | null): number {
  if (dte === null) return 1;
  if (dte <= 30) return 1;
  if (dte <= 120) return 5;
  return 25;
}

export function daysFromToday(isoDate: string): number {
  // A date-only ISO string parses as UTC midnight.
  const then = Date.parse(isoDate);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((then - today) / 86_400_000);
}

/** The rung this expiration would actually put the leg on. */
export function snappedStrike(isoDate: string): number {
  const step = gridStep(daysFromToday(isoDate));
  return Math.round(HELD_STRIKE / step) * step;
}

/** The last entry stands in for an expiration the broker lists no puts at. */
export const NOT_LISTED = DATES[DATES.length - 1];

export function strikeState(isoDate: string): PillDateItemState {
  if (isoDate === NOT_LISTED) return 'disabled';
  return snappedStrike(isoDate) === HELD_STRIKE ? 'available' : 'adjusted';
}

export function strikeNote(isoDate: string): string | undefined {
  if (isoDate === NOT_LISTED) return 'no puts listed';
  const snapped = snappedStrike(isoDate);
  return snapped === HELD_STRIKE ? undefined : `≈ ${snapped}`;
}

/** AM- and PM-settled contracts on the same Friday: one date, two keys. */
export interface Session { date: string; settle: 'AM' | 'PM' }
export const SESSIONS: Session[] = DATES.slice(0, 3).flatMap((date) => [{ date, settle: 'AM' as const }, { date, settle: 'PM' as const }]);
export const sessionKey = (s: Session): string => `${s.date}-${s.settle}`;
/** A venue counts expiration day itself, so its DTE runs one above calendar days. */
export const VENUE_DAY_OFFSET = 1;
