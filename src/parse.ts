import type { Area, Category } from './types';
import { DEFAULT_CATEGORIES } from './categories';
import { addDays, todayKey, weekdayIndex } from './dates';

export type DayWindow = 'morning' | 'afternoon' | 'evening';

export interface Parsed {
  title: string;
  area: Area;
  who: null;
  /** protected time (people / me): locked, never overlapped by tasks */
  protected: boolean;
  day: string | null;
  /** last day of a multi-day thing ("16th until friday 18th"), else null */
  endDay: string | null;
  start: number | null;
  duration: number;
  locked: boolean;
  fixed: boolean;
  /** "tomorrow morning" etc: where to look for a slot when no exact time is given */
  window: DayWindow | null;
}

const DAY_WORDS: Record<string, number> = {
  mon: 0, monday: 0,
  tue: 1, tues: 1, tuesday: 1,
  wed: 2, weds: 2, wednesday: 2,
  thu: 3, thur: 3, thurs: 3, thursday: 3,
  fri: 4, friday: 4,
  sat: 5, saturday: 5,
  sun: 6, sunday: 6,
};

const MONTH_RE =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const WORD_NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const NUM = '(\\d+(?:[.,]\\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten)';
const num = (w: string) => WORD_NUM[w.toLowerCase()] ?? Number(w.replace(',', '.'));

const escapeRe = (w: string) => w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');

/** Picks the category for an item. Order: calls, appointments, people time, tasks, me time. */
function matchCategory(text: string, cats: Category[]): { cat: Category | null; fixed: boolean } {
  const life = cats.find((c) => c.id === 'life') ?? cats.find((c) => c.kind === 'task') ?? null;
  if (/^\s*(call|text|email|message|ring|phone)\b/i.test(text)) return { cat: life, fixed: false };
  if (/#?\b(appointment|appt|dentist|doctor|nails?|hair|haircut|hairdresser|barber|physio|interview|flight|train|bus)\b/i.test(text)) {
    // still let a named category win, e.g. "athlio meeting"
    const named = cats.find((c) => c.kind === 'task' && c.id !== 'life' && c.keywords.some((k) => new RegExp(`#?\\b${escapeRe(k)}\\b`, 'i').test(text)));
    return { cat: named ?? life, fixed: true };
  }
  // people first ("study with friends" is friend time), then tasks, then me time ("read for school" is school)
  const ordered = [
    ...cats.filter((c) => c.kind === 'protected' && c.id !== 'me'),
    ...cats.filter((c) => c.kind === 'task'),
    ...cats.filter((c) => c.kind === 'protected' && c.id === 'me'),
  ];
  for (const c of ordered) {
    const words = [c.name, ...c.keywords].filter((w) => w.trim().length > 1);
    if (!words.length) continue;
    if (new RegExp(`#?\\b(${words.map(escapeRe).join('|')})\\b`, 'i').test(text)) return { cat: c, fixed: !!c.fixed };
  }
  return { cat: life, fixed: false };
}


/** Removes exactly the matched span (not the first equal substring). */
function cutAt(text: string, m: RegExpExecArray): string {
  return text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length);
}

/** Next date (today or later) for a day + month, as YYYY-MM-DD. */
function nextDate(day: number, month: number, today: string, year?: number): string | null {
  if (day < 1 || day > 31 || month < 0 || month > 11) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  let y = year ?? Number(today.slice(0, 4));
  const make = () => {
    const d = new Date(y, month, day, 12);
    return d.getMonth() === month ? `${y}-${pad(month + 1)}-${pad(day)}` : null;
  };
  let key = make();
  if (!key) return null;
  if (year == null && key < today) {
    y += 1;
    key = make();
  }
  return key;
}

/** Turns spoken-style phrases into the short forms the parser reads. */
function normalize(text: string): string {
  return (
    text
      // "it will last", "takes about" → "for"
      .replace(/\b(?:it\s+|that\s+)?(?:will\s+|should\s+|is\s+going\s+to\s+)?(?:last|lasts|lasting|take|takes|taking)\s+(?:about\s+|around\s+|roughly\s+)?/gi, ' for ')
      // "an hour and a half", "2 hours and a half"
      .replace(new RegExp(`\\b(?:${NUM}\\s+)?hours?\\s+and\\s+(?:a\\s+)?half\\b`, 'gi'), (_m, n) => ` ${Math.round(((n ? num(n) : 1) + 0.5) * 60)}m `)
      // "two and a half hours"
      .replace(new RegExp(`\\b${NUM}\\s+and\\s+a\\s+half\\s+hours?\\b`, 'gi'), (_m, n) => ` ${Math.round((num(n) + 0.5) * 60)}m `)
      .replace(/\bhalf\s+(?:an\s+)?hour\b/gi, ' 30m ')
      .replace(/\b(?:a\s+)?quarter\s+(?:of\s+an\s+)?hour\b/gi, ' 15m ')
      // "one hour", "two hours", "3 hours"
      .replace(new RegExp(`\\b${NUM}\\s+(?:hours?|hrs?)\\b`, 'gi'), (_m, n) => ` ${num(n)}h `)
      .replace(/\b(a|an|one|two|three|four|five|ten)\s+(?:minutes?|mins?)\b/gi, (_m, n) => ` ${num(n)}m `)
      // "for 2h" → "2h"
      .replace(/\bfor\s+(?=\d+(?:[.,]\d+)?\s?(?:h|hr|hrs|m|min|mins|minutes?)\b|\d{1,2}h\d{2}\b)/gi, ' ')
      .replace(/\b(?:at\s+)?noon\b/gi, ' 12:00 ')
      // "3 in the afternoon", "9 in the morning"
      .replace(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s+(?:o'?clock\s+)?in\s+the\s+(morning|afternoon|evening)\b/gi, (_m, h, mm, part) => {
        let H = Number(h) % 12;
        if (part.toLowerCase() !== 'morning') H += 12;
        return ` ${H}:${mm ?? '00'} `;
      })
      .replace(/\b(\d{1,2})\s+o'?clock\b/gi, ' at $1 ')
      // "Bucharest time": times are always the local time where you'll be
      .replace(/\b(?:in\s+)?(?:bucharest|romania|romanian|copenhagen|aarhus|denmark|danish|cet|eet|local|uk|london)\s+time\b/gi, ' ')
  );
}

const FILLER_START =
  /^\s*(?:(?:and|then|also|so|plus|oh)\s+)*(?:(?:i|we)\s+(?:have|need|want|got|gotta|should|must|will|'ll|am|'m)\s+(?:to\s+|got\s+)?(?:go\s+to\s+)?(?:a\s+|an\s+|my\s+|the\s+)?|i'?ve\s+got\s+(?:a\s+|an\s+|my\s+)?|remember\s+to\s+|remind\s+me\s+to\s+|don'?t\s+forget\s+(?:to\s+)?|there'?s\s+(?:a\s+|an\s+)?|(?:a|an|my)\s+)/i;

function cleanTitle(text: string): string {
  let t = text.replace(/#(\w+)/g, '$1').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i++) t = t.replace(FILLER_START, '').trim();
  t = t.replace(/[\s,.;:!-]+$/g, '').replace(/\s+(?:at|on|with|for|in|it|and|then|the|from|by|to)$/i, '').trim();
  return t;
}

/** Splits a brain dump into separate items: lines, sentences and "and then". */
export function splitDump(text: string): string[] {
  return text
    .split(/\r?\n+/)
    .flatMap((line) => line.split(/(?<=[a-z0-9)'"])[.!?;]\s+(?=[a-z])|\s*,?\s+and\s+then\s+|\s*,\s*then\s+/i))
    .map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim())
    .filter((l) => l.length > 1);
}

/**
 * Turns one item like "Athlio login bug 2h fri", "date night with him sat 20:00" or
 * "15th dec I have a nail appointment at 14:00, it will last an hour and a half"
 * into a block. Anything it doesn't recognise stays in the title.
 */
export function parseQuickAdd(input: string, today: string = todayKey(), cats: Category[] = DEFAULT_CATEGORIES): Parsed {
  let text = ` ${normalize(input.trim())} `;
  let m: RegExpExecArray | null;

  // duration: 1h30, 1.5h, 2h, 45m, 90 min
  let duration: number | null = null;
  m = /\s(\d{1,2})h(\d{2})\b/i.exec(text);
  if (m) {
    duration = Number(m[1]) * 60 + Number(m[2]);
    text = cutAt(text, m);
  }
  if (duration == null) {
    m = /\s(\d+(?:[.,]\d+)?)\s?(h|hr|hrs|hour|hours)\b/i.exec(text);
    if (m) {
      duration = Math.round(Number(m[1].replace(',', '.')) * 60);
      text = cutAt(text, m);
    }
  }
  if (duration == null) {
    m = /\s(\d+)\s?(m|min|mins|minutes?)\b/i.exec(text);
    if (m) {
      duration = Number(m[1]);
      text = cutAt(text, m);
    }
  }

  // explicit dates: 15th dec, dec 15, 15 december, 15/12, the 15th
  let day: string | null = null;
  let endDay: string | null = null;
  const WD = `(?:(?:${Object.keys(DAY_WORDS).join('|')})\\s+)?`;
  m = new RegExp(`\\s(?:from\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|to|until)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\b`, 'i').exec(text);
  if (m) {
    const month = MONTHS.indexOf(m[3].slice(0, 3).toLowerCase());
    const end = nextDate(Number(m[2]), month, today);
    const startDay = end ? nextDate(Number(m[1]), month, today, Number(end.slice(0, 4))) : null;
    if (startDay && end && end > startDay) {
      day = startDay;
      endDay = end;
      text = cutAt(text, m);
    }
  }
  const dateRules: [RegExp, (m: RegExpExecArray) => string | null][] = [
    [new RegExp(`\\s(?:on\\s+|from\\s+)?${WD}(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\b`, 'i'), (m) => nextDate(Number(m[1]), MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), today)],
    [new RegExp(`\\s(?:on\\s+|from\\s+)?${WD}${MONTH_RE}\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i'), (m) => nextDate(Number(m[2]), MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), today)],
    [/\s(?:on\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, (m) => nextDate(Number(m[1]), Number(m[2]) - 1, today, m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : undefined)],
    [new RegExp(`\\s(?:on\\s+|from\\s+)?${WD}(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)\\b`, 'i'), (m) => {
      const t = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 1);
      const d = Number(m[1]);
      const thisMonth = nextDate(d, t.getMonth(), today, t.getFullYear());
      if (thisMonth && thisMonth >= today) return thisMonth;
      const n = new Date(t.getFullYear(), t.getMonth() + 1, 1);
      return nextDate(d, n.getMonth(), today, n.getFullYear());
    }],
    [/\sin\s+(\d+|a|an|one|two|three|four|five|six|seven)\s+(days?|weeks?)\b/i, (m) => addDays(today, num(m[1]) * (/week/i.test(m[2]) ? 7 : 1))],
  ];
  for (const [re, resolve] of day ? [] : dateRules) {
    m = re.exec(text);
    if (m) {
      const d = resolve(m);
      if (d) {
        day = d;
        text = cutAt(text, m);
        break;
      }
    }
  }

  // "... until friday 18th", "to the 20th", "- 18 dec", "until sunday"
  if (day && !endDay) {
    m = new RegExp(
      `\\s(?:until|till|til|to|through|thru|-|–)\\s+(?:(${Object.keys(DAY_WORDS).join('|')})\\s*)?(?:the\\s+)?(?:(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(?:of\\s+)?${MONTH_RE})?)?(?=\\s|$)`,
      'i',
    ).exec(text);
    if (m && (m[1] || m[2])) {
      let end: string | null = null;
      if (m[2]) {
        const startMonth = Number(day.slice(5, 7)) - 1;
        const month = m[3] ? MONTHS.indexOf(m[3].slice(0, 3).toLowerCase()) : startMonth;
        end = nextDate(Number(m[2]), month, day, Number(day.slice(0, 4)));
        if (end && end < day) {
          end = m[3]
            ? nextDate(Number(m[2]), month, day, Number(day.slice(0, 4)) + 1)
            : nextDate(Number(m[2]), (month + 1) % 12, day, month === 11 ? Number(day.slice(0, 4)) + 1 : Number(day.slice(0, 4)));
        }
      } else if (m[1]) {
        const target = DAY_WORDS[m[1].toLowerCase()];
        end = addDays(day, (target - weekdayIndex(day) + 7) % 7);
      }
      if (end && end > day && end <= addDays(day, 60)) {
        endDay = end;
        text = cutAt(text, m);
      }
    }
  }

  // time: 15:30, 15.30, at 9, 9am, 8pm
  let start: number | null = null;
  const ampm = /\s(?:at\s)?(\d{1,2})(?:[:.](\d{2}))?\s?(am|pm)\b/i.exec(text);
  m = ampm ? null : /\s(?:at\s|from\s)?(\d{1,2})[:.](\d{2})\b/i.exec(text);
  if (ampm) {
    let h = Number(ampm[1]) % 12;
    if (ampm[3].toLowerCase() === 'pm') h += 12;
    start = h * 60 + Number(ampm[2] ?? 0);
    text = cutAt(text, ampm);
  } else if (m && Number(m[1]) < 24 && Number(m[2]) < 60) {
    start = Number(m[1]) * 60 + Number(m[2]);
    text = cutAt(text, m);
  } else {
    m = /\sat\s(\d{1,2})\b/i.exec(text);
    if (m && Number(m[1]) < 24) {
      start = Number(m[1]) * 60;
      text = cutAt(text, m);
    }
  }
  // "15:00 - 16:30" → the end time sets the duration
  m = /\s*(?:-|–|\bto\b|\buntil\b|\btill\b)\s*(\d{1,2})[:.](\d{2})\b/i.exec(text);
  if (m && start != null) {
    const end = Number(m[1]) * 60 + Number(m[2]);
    if (end > start) {
      duration ??= end - start;
      text = cutAt(text, m);
    }
  }

  // part of day
  let window: DayWindow | null = null;
  m = /\s(today|tonight|tomorrow|tmrw|tmr)\b/i.exec(text);
  if (m) {
    if (!day) day = /^to(day|night)$/i.test(m[1]) ? today : addDays(today, 1);
    if (/^tonight$/i.test(m[1])) window = 'evening';
    text = cutAt(text, m);
  } else if (!day) {
    m = new RegExp(`\\s(?:on\\s|next\\s|this\\s)?(${Object.keys(DAY_WORDS).join('|')})\\b`, 'i').exec(text);
    if (m) {
      const target = DAY_WORDS[m[1].toLowerCase()];
      const diff = (target - weekdayIndex(today) + 7) % 7;
      day = addDays(today, diff);
      text = cutAt(text, m);
    }
  }
  m = /\s(?:in\s+the\s+|this\s+|during\s+the\s+)?(morning|afternoon|evening)\b/i.exec(text);
  if (m) {
    window = m[1].toLowerCase() as DayWindow;
    text = cutAt(text, m);
  }

  // explicit lock
  let locked = false;
  if (/\s(lock|locked)\b/i.test(text)) {
    locked = true;
    text = text.replace(/\s(lock|locked)\b/gi, ' ');
  }

  // category (keywords stay in the title)
  const { cat, fixed } = matchCategory(text, cats);
  const area = cat?.id ?? 'life';
  const isProt = cat?.kind === 'protected';
  if (isProt) locked = true;

  let title = cleanTitle(text);
  if (!title) title = cat?.name ?? 'Untitled';
  title = title.charAt(0).toUpperCase() + title.slice(1);

  return { title, area, who: null, protected: isProt, day, endDay, start, duration: duration ?? cat?.duration ?? (isProt ? 120 : 60), locked, fixed, window };
}
