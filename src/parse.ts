import type { Area, Who } from './types';
import { addDays, weekdayIndex } from './dates';

export interface Parsed {
  title: string;
  area: Area;
  who: Who;
  day: string | null;
  start: number | null;
  duration: number;
  locked: boolean;
  fixed: boolean;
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

// Order matters: the first match wins.
const AREA_RULES: { re: RegExp; area: Area; who?: Who; fixed?: boolean }[] = [
  { re: /#?\b(him|bf|boyfriend|date night|date)\b/, area: 'people', who: 'him' },
  { re: /#?\b(friends?|bestie|best friend|girls)\b/, area: 'people', who: 'friends' },
  { re: /#?\b(athlio)\b/, area: 'athlio' },
  { re: /#?\b(icon)\b/, area: 'icon' },
  { re: /#?\b(perron|cwa|shift|work)\b/, area: 'work', fixed: true },
  { re: /#?\b(school|class|lecture|presentation|exam|canvas|assignment|group project|school project)\b/, area: 'school' },
  { re: /#?\b(portfolio|music video|side project|personal project|projects?)\b/, area: 'projects' },
  { re: /#?\b(pack|packing|laundry|cook|cooking|groceries|shopping|tidy|chores?|dishes)\b/, area: 'life' },
  { re: /#?\b(nap|me time|gym|yoga|read|reading|bath|walk|rest|sleep in)\b/, area: 'me' },
];

/** Removes exactly the matched span (not the first equal substring). */
function cutAt(text: string, m: RegExpExecArray): string {
  return text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length);
}

const DEFAULT_DURATION: Partial<Record<Area, number>> = { people: 120, me: 60, work: 180 };

/**
 * Turns one line like "Athlio login bug 2h fri" or "date night with him sat 20:00"
 * into a block. Anything it doesn't recognise stays in the title.
 */
export function parseQuickAdd(input: string, today: string): Parsed {
  let text = ` ${input.trim()} `;
  const lower = () => text.toLowerCase();

  // duration: 1h30, 1.5h, 2h, 45m, 90 min
  let duration: number | null = null;
  let m = /\s(\d{1,2})h(\d{2})\b/i.exec(text);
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

  // time: 15:30, 15.30, at 9, 9am, 8pm
  let start: number | null = null;
  const ampm = /\s(?:at\s)?(\d{1,2})(?:[:.](\d{2}))?\s?(am|pm)\b/i.exec(text);
  m = ampm ? null : /\s(?:at\s)?(\d{1,2})[:.](\d{2})\b/i.exec(text);
  if (ampm) {
    let h = Number(ampm[1]) % 12;
    if (ampm[3].toLowerCase() === 'pm') h += 12;
    start = h * 60 + Number(ampm[2] ?? 0);
    text = cutAt(text, ampm);
  } else if (m && Number(m[1]) < 24 && Number(m[2]) < 60) {
    start = Number(m[1]) * 60 + Number(m[2]);
    text = cutAt(text, m);
  } else {
    {
      m = /\sat\s(\d{1,2})\b/i.exec(text);
      if (m && Number(m[1]) < 24) {
        start = Number(m[1]) * 60;
        text = cutAt(text, m);
      }
    }
  }

  // day
  let day: string | null = null;
  m = /\s(today|tonight|tomorrow|tmrw|tmr)\b/i.exec(text);
  if (m) {
    day = /^to(day|night)$/i.test(m[1]) ? today : addDays(today, 1);
    text = cutAt(text, m);
  } else {
    m = new RegExp(`\\s(?:on\\s|next\\s)?(${Object.keys(DAY_WORDS).join('|')})\\b`, 'i').exec(text);
    if (m) {
      const target = DAY_WORDS[m[1].toLowerCase()];
      const diff = (target - weekdayIndex(today) + 7) % 7;
      day = addDays(today, diff);
      text = cutAt(text, m);
    }
  }

  // explicit lock
  let locked = false;
  if (/\s(lock|locked)\b/i.test(text)) {
    locked = true;
    text = text.replace(/\s(lock|locked)\b/gi, ' ');
  }

  // area (matched on the remaining text, keywords stay in the title)
  let area: Area = 'life';
  let who: Who = null;
  let fixed = false;
  let matched = false;
  for (const rule of AREA_RULES) {
    if (rule.re.test(lower())) {
      area = rule.area;
      who = rule.who ?? null;
      fixed = !!rule.fixed;
      matched = true;
      break;
    }
  }
  if (!matched) area = 'life';
  // people time and me time are protected by default
  if (area === 'people' || area === 'me') locked = true;

  text = text.replace(/#(\w+)/g, '$1');
  let title = text.replace(/\s+/g, ' ').replace(/\s(at|on|with)\s*$/i, '').trim();
  if (!title) title = area === 'people' ? (who === 'him' ? 'Time with him' : 'Friend time') : 'Untitled';
  title = title.charAt(0).toUpperCase() + title.slice(1);

  return {
    title,
    area,
    who,
    day,
    start,
    duration: duration ?? DEFAULT_DURATION[area] ?? 60,
    locked,
    fixed,
  };
}
