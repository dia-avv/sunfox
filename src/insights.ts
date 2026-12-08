import type { Block, Category, Settings } from './types';
import { addDays, daysBetween, nowMin, todayKey, weekdayIndex } from './dates';
import { freeSlot } from './schedule';

/** Days since the last block matching `pred` that happened (done) on or before today. null = never. */
export function daysSince(blocks: Block[], pred: (b: Block) => boolean, today = todayKey()): number | null {
  const last = blocks
    .filter((b) => pred(b) && b.status === 'done' && b.day <= today)
    .map((b) => b.day)
    .sort()
    .pop();
  return last ? daysBetween(last, today) : null;
}

/** The day the check-in is about: before 05:00 it's still yesterday. */
export function checkinDay(): string {
  return nowMin() < 5 * 60 ? addDays(todayKey(), -1) : todayKey();
}

export function needsCheckin(blocks: Block[], settings: Settings): boolean {
  const day = checkinDay();
  const [h, m] = settings.checkin_time.split(':').map(Number);
  const late = day !== todayKey() || nowMin() >= h * 60 + m;
  return late && blocks.some((b) => b.day === day && b.status === 'planned');
}

/** The fox's mood for a day: worried when something keeps slipping or the day is overloaded. */
export function foxMood(blocks: Block[], day: string, cats: Category[]): 'happy' | 'worried' | 'sleepy' {
  const dayBlocks = blocks.filter((b) => b.day === day && b.status !== 'dropped');
  if (!dayBlocks.length) return 'sleepy';
  if (dayBlocks.some((b) => b.moved_count >= 2 && b.status === 'planned')) return 'worried';
  const taskMin = dayBlocks.filter((b) => cats.find((c) => c.id === b.area)?.kind !== 'protected').reduce((s, b) => s + b.duration_min, 0);
  return taskMin > 9 * 60 ? 'worried' : 'happy';
}

/** How many days without it before the app nags: target 3/week → 5 days, 2 → 7, 1 → 14. */
export const neglectDays = (target: number) => Math.max(3, Math.round(14 / Math.max(1, target)));

/** Suggests a slot for protected time within the next 7 days: evenings on weekdays, from noon at weekends. */
export function suggestSlot(blocks: Block[], settings: Settings, duration: number): { day: string; start: number } | null {
  const today = todayKey();
  for (let i = 0; i < 7; i++) {
    const day = addDays(today, i);
    const weekend = weekdayIndex(day) >= 5;
    let notBefore = weekend ? 12 * 60 : 17 * 60;
    if (i === 0) notBefore = Math.max(notBefore, nowMin());
    const start = freeSlot(blocks, day, duration, settings, notBefore);
    if (start != null) return { day, start };
  }
  return null;
}
