export type Area = 'school' | 'athlio' | 'icon' | 'projects' | 'work' | 'life' | 'people' | 'me';
export type Who = 'him' | 'friends' | null;
export type Status = 'planned' | 'done' | 'dropped';

export interface Block {
  id: string;
  title: string;
  area: Area;
  who: Who;
  day: string; // YYYY-MM-DD, local
  start_min: number | null; // minutes from midnight, null = not placed yet
  duration_min: number;
  locked: boolean; // tasks can never be scheduled over it
  fixed: boolean; // work shifts, classes: things you don't choose
  status: Status;
  moved_count: number;
}

export type NewBlock = Omit<Block, 'id'>;

export interface Settings {
  targets: { him: number; friends: number; me: number };
  checkin_time: string; // HH:MM
  day_start: number; // minutes
  day_end: number; // minutes
  tz?: string; // IANA time zone, used for reminders
}

export const DEFAULT_SETTINGS: Settings = {
  targets: { him: 3, friends: 2, me: 3 },
  checkin_time: '21:30',
  day_start: 8 * 60,
  day_end: 22 * 60,
};

export interface AreaStyle {
  label: string;
  tint: string;
  ink: string;
  dot: string;
}

export const AREAS: Record<Area, AreaStyle> = {
  school: { label: 'School', tint: '#F4D58D', ink: '#6B4A12', dot: '#E8B23A' },
  athlio: { label: 'Athlio', tint: '#F8C9A0', ink: '#7A3410', dot: '#E07A2F' },
  icon: { label: 'ICON', tint: '#F2B5A0', ink: '#7A2A12', dot: '#C4532D' },
  projects: { label: 'Projects', tint: '#EBD3B5', ink: '#5E3D1C', dot: '#A9743F' },
  work: { label: 'Work', tint: '#E9DDCD', ink: '#5C4A3D', dot: '#8C7564' },
  life: { label: 'Life admin', tint: '#F1E3B8', ink: '#5A4A16', dot: '#C9A646' },
  people: { label: 'People', tint: '#B33A3A', ink: '#FFF8EE', dot: '#B33A3A' },
  me: { label: 'Me time', tint: '#FAD7B5', ink: '#7A3E0C', dot: '#D9822B' },
};

export const TASK_AREAS: Area[] = ['school', 'athlio', 'icon', 'projects', 'work', 'life'];
