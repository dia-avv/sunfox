import type { AreaStyle, Block, Category, Settings } from './types';
import { PALETTE } from './types';

/** What a new person starts with. Everything is editable in Settings. */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'school', name: 'School', kind: 'task', color: 'mustard', keywords: ['school', 'class', 'lecture', 'presentation', 'exam', 'assignment', 'study', 'homework', 'group project'] },
  { id: 'work', name: 'Work', kind: 'task', color: 'stone', fixed: true, duration: 180, keywords: ['work', 'shift', 'job'] },
  { id: 'projects', name: 'Projects', kind: 'task', color: 'sand', keywords: ['project', 'projects', 'portfolio', 'side project'] },
  { id: 'life', name: 'Life admin', kind: 'task', color: 'straw', keywords: ['pack', 'packing', 'laundry', 'cook', 'cooking', 'groceries', 'shopping', 'tidy', 'clean', 'chores', 'dishes', 'email', 'pay', 'book'] },
  { id: 'him', name: 'Partner', kind: 'protected', color: 'red', target: 3, duration: 120, keywords: ['bf', 'boyfriend', 'gf', 'girlfriend', 'partner', 'date', 'date night'] },
  { id: 'friends', name: 'Friends', kind: 'protected', color: 'terracotta', target: 2, duration: 120, keywords: ['friend', 'friends', 'bestie', 'best friend', 'girls'] },
  { id: 'family', name: 'Family', kind: 'protected', color: 'plum', target: 1, duration: 120, keywords: ['family', 'parents', 'mum', 'mom', 'mother', 'dad', 'father', 'grandma', 'grandpa', 'sister', 'brother', 'cousin', 'aunt', 'uncle'] },
  { id: 'me', name: 'Me time', kind: 'protected', color: 'peach', target: 3, duration: 60, keywords: ['nap', 'me time', 'gym', 'yoga', 'read', 'reading', 'bath', 'walk', 'rest', 'sleep in'] },
];

/** Categories from before they were editable, so old blocks keep their look. */
const LEGACY: Record<string, Category> = {
  athlio: { id: 'athlio', name: 'Athlio', kind: 'task', color: 'orange', keywords: ['athlio'] },
  icon: { id: 'icon', name: 'ICON', kind: 'task', color: 'rose', keywords: ['icon'] },
};

const OTHER: AreaStyle = { label: 'Other', tint: '#E9DDCD', ink: '#5C4A3D', dot: '#8C7564', protected: false };

/**
 * The person's categories. Until they edit them: the defaults, plus any old category
 * their blocks still use (so nobody loses "Athlio" or "ICON").
 */
export function resolveCategories(settings: Settings, blocks: Block[]): Category[] {
  if (settings.categories && settings.categories.length) return settings.categories;
  const cats = DEFAULT_CATEGORIES.map((c) => ({ ...c, keywords: [...c.keywords] }));
  const used = new Set(blocks.map((b) => b.area));
  const legacy = Object.values(LEGACY).filter((c) => used.has(c.id));
  // legacy work keywords from the first version
  if (used.has('work')) cats.find((c) => c.id === 'work')!.keywords.push('perron', 'cwa');
  // first version's target names
  const t = settings.targets ?? {};
  for (const c of cats) if (c.kind === 'protected' && typeof t[c.id] === 'number') c.target = t[c.id];
  if (used.has('him')) {
    const him = cats.find((c) => c.id === 'him')!;
    him.name = 'Him';
    him.keywords.push('him');
  }
  return [...legacy, ...cats];
}

export function styleFor(area: string, cats: Category[]): AreaStyle {
  const c = cats.find((x) => x.id === area);
  if (!c) return OTHER;
  const p = PALETTE[c.color] ?? PALETTE.stone;
  return { label: c.name, tint: p.tint, ink: p.ink, dot: p.dot, protected: c.kind === 'protected' };
}

export const isProtected = (area: string, cats: Category[]) => cats.find((c) => c.id === area)?.kind === 'protected';

export function newCategoryId(name: string, cats: Category[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'category';
  let id = base;
  for (let i = 2; cats.some((c) => c.id === id); i++) id = `${base}-${i}`;
  return id;
}
