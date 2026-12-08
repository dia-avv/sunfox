import type { Block, Settings } from './types';
import { addDays, daysBetween, fmtTime, nowMin, todayKey, weekdayIndex } from './dates';
import { freeSlot } from './schedule';

export const isFriends = (b: Block) => b.area === 'people' && b.who === 'friends';
export const isHim = (b: Block) => b.area === 'people' && b.who === 'him';
export const isMe = (b: Block) => b.area === 'me';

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

/** One blunt line for the top of Today. */
export function foxLine(blocks: Block[], day: string): { text: string; mood: 'happy' | 'worried' | 'sleepy' } {
  const today = todayKey();
  const dayBlocks = blocks.filter((b) => b.day === day && b.status !== 'dropped');
  const tasks = dayBlocks.filter((b) => b.area !== 'people' && b.area !== 'me');
  const people = dayBlocks.filter((b) => b.area === 'people').sort((a, b) => (a.start_min ?? 0) - (b.start_min ?? 0));
  const slipping = dayBlocks.find((b) => b.moved_count >= 2 && b.status === 'planned');
  const friendsGap = daysSince(blocks, isFriends);

  if (day === today && slipping) return { text: `"${slipping.title}" has been moved ${slipping.moved_count} times. Today you do it or drop it.`, mood: 'worried' };
  if (!dayBlocks.length) return { text: day < today ? 'Nothing logged this day.' : 'Nothing planned. Keep it that way or add something below.', mood: 'sleepy' };
  const n = `${tasks.length} block${tasks.length === 1 ? '' : 's'}`;
  if (people.length) {
    const p = people[0];
    const at = p.start_min != null ? ` at ${fmtTime(p.start_min)}` : '';
    return { text: `${n}, then ${p.title.toLowerCase()}${at}. Don't let tasks eat into it.`, mood: 'happy' };
  }
  if (day >= today && friendsGap != null && friendsGap >= 7) return { text: `${n} today. No friend time in ${friendsGap} days.`, mood: 'worried' };
  const hours = tasks.reduce((s, b) => s + b.duration_min, 0) / 60;
  if (hours > 9) return { text: `${n}, ${hours.toFixed(1)}h of tasks. That's too much for one day. Move something.`, mood: 'worried' };
  return { text: `${n} today. No people time planned.`, mood: 'happy' };
}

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
