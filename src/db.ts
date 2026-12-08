import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Block, NewBlock, Settings } from './types';
import { DEFAULT_SETTINGS } from './types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

export interface Repo {
  load(from: string, to: string): Promise<Block[]>;
  insert(b: NewBlock): Promise<Block>;
  update(id: string, patch: Partial<Block>): Promise<void>;
  remove(id: string): Promise<void>;
  getSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;
}

const COLS = 'id,title,area,who,day,start_min,duration_min,locked,fixed,status,moved_count';

/** First-version blocks stored people time as area "people" + who; now the category is the area. */
const upgrade = (b: Block): Block => (b.area === 'people' ? { ...b, area: b.who ?? 'family', who: null } : b);

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function supabaseRepo(sb: SupabaseClient): Repo {
  return {
    async load(from, to) {
      const { data, error } = await sb.from('blocks').select(COLS).gte('day', from).lte('day', to).order('day').order('start_min');
      fail(error);
      return ((data ?? []) as Block[]).map(upgrade);
    },
    async insert(b) {
      const { data, error } = await sb.from('blocks').insert(b).select(COLS).single();
      fail(error);
      return upgrade(data as Block);
    },
    async update(id, patch) {
      const { id: _ignore, ...rest } = patch;
      const { error } = await sb.from('blocks').update(rest).eq('id', id);
      fail(error);
    },
    async remove(id) {
      const { error } = await sb.from('blocks').delete().eq('id', id);
      fail(error);
    },
    async getSettings() {
      const { data, error } = await sb.from('settings').select('*').maybeSingle();
      fail(error);
      if (!data) return DEFAULT_SETTINGS;
      const { targets, checkin_time, day_start, day_end, tz, categories } = data as Settings;
      return { ...DEFAULT_SETTINGS, targets: targets ?? {}, checkin_time, day_start, day_end, ...(tz ? { tz } : {}), ...(categories ? { categories } : {}) };
    },
    async saveSettings(s) {
      const { data: u } = await sb.auth.getUser();
      const { error } = await sb.from('settings').upsert({ user_id: u.user?.id, ...s });
      fail(error);
    },
  };
}

/** Fallback when Supabase isn't configured: data stays on this device only. */
export function localRepo(): Repo {
  const read = (): Block[] => {
    try {
      return JSON.parse(localStorage.getItem('sunfox.blocks') ?? '[]');
    } catch {
      return [];
    }
  };
  const write = (bs: Block[]) => {
    try {
      localStorage.setItem('sunfox.blocks', JSON.stringify(bs));
    } catch {
      /* storage full or blocked */
    }
  };
  return {
    async load(from, to) {
      return read().filter((b) => b.day >= from && b.day <= to).map(upgrade);
    },
    async insert(b) {
      const block = { ...b, id: crypto.randomUUID() };
      write([...read(), block]);
      return block;
    },
    async update(id, patch) {
      write(read().map((b) => (b.id === id ? { ...b, ...patch } : b)));
    },
    async remove(id) {
      write(read().filter((b) => b.id !== id));
    },
    async getSettings() {
      try {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('sunfox.settings') ?? '{}') };
      } catch {
        return DEFAULT_SETTINGS;
      }
    },
    async saveSettings(s) {
      try {
        localStorage.setItem('sunfox.settings', JSON.stringify(s));
      } catch {
        /* ignore */
      }
    },
  };
}
