/** A category id, e.g. "school", "him", "me". Each person defines their own in Settings. */
export type Area = string;
export type Status = 'planned' | 'done' | 'dropped';

export interface Block {
  id: string;
  title: string;
  area: Area;
  who: string | null; // legacy column, always null for new blocks
  day: string; // YYYY-MM-DD, local
  start_min: number | null; // minutes from midnight, null = not placed yet
  duration_min: number;
  locked: boolean; // tasks can never be scheduled over it
  fixed: boolean; // work shifts, classes: things you don't choose
  status: Status;
  moved_count: number;
}

export type NewBlock = Omit<Block, 'id'>;

/** Warm palette; ink is the readable text colour on the tint. */
export const PALETTE = {
  red: { tint: '#B33A3A', ink: '#FFF8EE', dot: '#B33A3A' },
  plum: { tint: '#8E3B46', ink: '#FFF8EE', dot: '#8E3B46' },
  terracotta: { tint: '#C4532D', ink: '#FFF8EE', dot: '#C4532D' },
  brown: { tint: '#5A3826', ink: '#FFF8EE', dot: '#5A3826' },
  rose: { tint: '#F2B5A0', ink: '#7A2A12', dot: '#D46A4E' },
  orange: { tint: '#F8C9A0', ink: '#7A3410', dot: '#E07A2F' },
  peach: { tint: '#FAD7B5', ink: '#7A3E0C', dot: '#D9822B' },
  mustard: { tint: '#F4D58D', ink: '#6B4A12', dot: '#E8B23A' },
  straw: { tint: '#F1E3B8', ink: '#5A4A16', dot: '#C9A646' },
  sand: { tint: '#EBD3B5', ink: '#5E3D1C', dot: '#A9743F' },
  stone: { tint: '#E9DDCD', ink: '#5C4A3D', dot: '#8C7564' },
} as const;

export type PaletteKey = keyof typeof PALETTE;

/**
 * Something you plan time for.
 * - task: work you want to get done (school, a job, a side project)
 * - protected: time you guard for people or yourself; locked by default, with a weekly target
 */
export interface Category {
  id: string;
  name: string;
  kind: 'task' | 'protected';
  color: PaletteKey;
  keywords: string[]; // words in quick add that pick this category
  target?: number; // protected only: blocks per week
  fixed?: boolean; // task only: happens at a set time (shifts, classes)
  duration?: number; // default minutes when none is typed
}

export interface Settings {
  targets: Record<string, number>; // legacy, kept for old rows
  checkin_time: string; // HH:MM
  day_start: number; // minutes
  day_end: number; // minutes
  tz?: string; // IANA time zone, used for reminders
  categories?: Category[] | null;
}

export const DEFAULT_SETTINGS: Settings = {
  targets: {},
  checkin_time: '21:30',
  day_start: 8 * 60,
  day_end: 22 * 60,
};

export interface AreaStyle {
  label: string;
  tint: string;
  ink: string;
  dot: string;
  protected: boolean;
}
