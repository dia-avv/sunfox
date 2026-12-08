import type { Block, Settings } from './types';
import { addDays, fmtTime, shortDay } from './dates';
import type { Parsed } from './parse';

const STEP = 15;

function occupied(blocks: Block[], day: string, ignoreId?: string) {
  return blocks.filter(
    (b) => b.day === day && b.start_min != null && b.status !== 'dropped' && b.id !== ignoreId,
  );
}

function overlaps(aStart: number, aDur: number, bStart: number, bDur: number) {
  return aStart < bStart + bDur && bStart < aStart + aDur;
}

/** First free start time on `day` at or after `notBefore`, or null if the day is full. */
export function freeSlot(
  blocks: Block[],
  day: string,
  duration: number,
  settings: Settings,
  notBefore: number,
  ignoreId?: string,
): number | null {
  const taken = occupied(blocks, day, ignoreId);
  let t = Math.max(settings.day_start, Math.ceil(notBefore / STEP) * STEP);
  while (t + duration <= settings.day_end) {
    const clash = taken.find((b) => overlaps(t, duration, b.start_min!, b.duration_min));
    if (!clash) return t;
    t = Math.ceil((clash.start_min! + clash.duration_min) / STEP) * STEP;
  }
  return null;
}

/** Searches forward day by day. */
export function nextFreeSlot(
  blocks: Block[],
  fromDay: string,
  duration: number,
  settings: Settings,
  notBefore: number,
  ignoreId?: string,
  maxDays = 14,
): { day: string; start: number } | null {
  for (let i = 0; i < maxDays; i++) {
    const day = addDays(fromDay, i);
    const start = freeSlot(blocks, day, duration, settings, i === 0 ? notBefore : 0, ignoreId);
    if (start != null) return { day, start };
  }
  return null;
}

export interface Placement {
  day: string;
  start: number | null;
  note?: string;
}

/** Decides where a quick-added item goes. Tasks never land on locked time. */
export function place(
  blocks: Block[],
  p: Parsed,
  settings: Settings,
  today: string,
  now: number,
): Placement {
  const isProtected = p.area === 'people' || p.area === 'me';
  const day = p.day ?? today;

  if (p.start != null) {
    if (isProtected || p.fixed) return { day, start: p.start };
    const lockedClash = occupied(blocks, day).find(
      (b) => b.locked && overlaps(p.start!, p.duration, b.start_min!, b.duration_min),
    );
    if (!lockedClash) return { day, start: p.start };
    const alt = nextFreeSlot(blocks, day, p.duration, settings, p.start);
    return alt
      ? { ...alt, note: `${fmtTime(p.start)} is locked (${lockedClash.title}), so it's at ${shortDay(alt.day)} ${fmtTime(alt.start)} instead.` }
      : { day, start: null, note: `${fmtTime(p.start)} is locked and there's no free slot after it. Added unplaced.` };
  }

  const notBefore = day === today ? now : 0;
  if (p.day) {
    const start = freeSlot(blocks, day, p.duration, settings, notBefore);
    return start != null
      ? { day, start }
      : { day, start: null, note: `${shortDay(day)} is full. Added unplaced: drop something or give it a time.` };
  }
  const alt = nextFreeSlot(blocks, day, p.duration, settings, notBefore);
  return alt ?? { day, start: null, note: 'No free slot in the next two weeks. Added unplaced.' };
}
