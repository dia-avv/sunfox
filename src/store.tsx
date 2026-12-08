import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Repo } from './db';
import type { Block, Category, NewBlock, Settings } from './types';
import { resolveCategories } from './categories';
import { DEFAULT_SETTINGS } from './types';
import { addDays, fmtTime, nowMin, shortDay, todayKey } from './dates';
import { parseQuickAdd, splitDump } from './parse';
import { nextFreeSlot, place } from './schedule';

interface Store {
  blocks: Block[];
  categories: Category[];
  settings: Settings;
  loading: boolean;
  error: string | null;
  toast: string | null;
  setToast(t: string | null): void;
  quickAdd(text: string, onDay?: string): Promise<string>;
  addMany(text: string, onDay?: string): Promise<number>;
  add(b: NewBlock): Promise<void>;
  update(id: string, patch: Partial<Block>): Promise<void>;
  remove(id: string): Promise<void>;
  moveToNextSlot(id: string): Promise<{ day: string; start: number } | null>;
  saveSettings(s: Settings): Promise<void>;
  reload(): Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}

export function StoreProvider({ repo, children }: { repo: Repo; children: ReactNode }) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const bumpNoteRef = useRef<string | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const reload = useCallback(async () => {
    const t = todayKey();
    try {
      const [bs, s] = await Promise.all([repo.load(addDays(t, -60), addDays(t, 240)), repo.getSettings()]);
      setBlocks(bs);
      setSettings(s);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    reload();
    const onVisible = () => document.visibilityState === 'visible' && reload();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', reload);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', reload);
    };
  }, [reload]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), Math.min(15000, 4000 + toast.length * 40));
    return () => clearTimeout(id);
  }, [toast]);

  const guard = useCallback(
    async (fn: () => Promise<void>) => {
      try {
        await fn();
      } catch (e) {
        setToast(`Couldn't save: ${(e as Error).message}`);
        reload();
      }
    },
    [reload],
  );

  const add = useCallback(
    (b: NewBlock) =>
      guard(async () => {
        const saved = await repo.insert(b);
        let all = [...blocksRef.current, saved];
        blocksRef.current = all;
        setBlocks(all);
        if (!saved.locked || saved.start_min == null) return;
        // Locked time wins: push any flexible task it overlaps to the next free slot.
        const end = saved.start_min + saved.duration_min;
        const clashes = all.filter(
          (x) =>
            x.id !== saved.id && x.day === saved.day && x.start_min != null && x.status === 'planned' &&
            !x.locked && !x.fixed && x.start_min < end && saved.start_min! < x.start_min + x.duration_min,
        );
        const notes: string[] = [];
        for (const c of clashes) {
          const slot = nextFreeSlot(all, saved.day, c.duration_min, settingsRef.current, end, c.id);
          const patch = { day: slot?.day ?? saved.day, start_min: slot?.start ?? null };
          all = all.map((x) => (x.id === c.id ? { ...x, ...patch } : x));
          blocksRef.current = all;
          setBlocks(all);
          await repo.update(c.id, patch);
          notes.push(slot ? `${c.title} → ${shortDay(slot.day)} ${fmtTime(slot.start)}` : `${c.title} → unplaced`);
        }
        if (notes.length) {
          bumpNoteRef.current = `Locked time wins, moved: ${notes.join('; ')}`;
          setToast(bumpNoteRef.current);
        }
      }),
    [repo, guard],
  );

  const quickAdd = useCallback(
    async (text: string, onDay?: string) => {
      const today = todayKey();
      const p = parseQuickAdd(text, today, resolveCategories(settingsRef.current, blocksRef.current));
      if (onDay && !p.day && onDay !== today) p.day = onDay;

      // Multi-day ("16th until friday 18th"): one locked block per day, whole day unless times were given.
      if (p.day && p.endDay) {
        const days: string[] = [];
        for (let d = p.day; d <= p.endDay; d = addDays(d, 1)) days.push(d);
        bumpNoteRef.current = null;
        for (const [i, d] of days.entries()) {
          const start = p.start ?? settings.day_start;
          await add({
            title: `${p.title} (${i + 1}/${days.length})`,
            area: p.area,
            who: p.who,
            day: d,
            start_min: start,
            duration_min: p.start != null ? p.duration : settings.day_end - settings.day_start,
            locked: true,
            fixed: p.fixed,
            status: 'planned',
            moved_count: 0,
          });
        }
        const line = `${p.title} → ${shortDay(p.day)} to ${shortDay(p.endDay)} (${days.length} days, locked)`;
        return bumpNoteRef.current ? `${line}. ${bumpNoteRef.current}` : line;
      }

      const where = place(blocksRef.current, p, settings, today, nowMin());
      bumpNoteRef.current = null;
      await add({
        title: p.title,
        area: p.area,
        who: p.who,
        day: where.day,
        start_min: where.start,
        duration_min: p.duration,
        locked: p.locked,
        fixed: p.fixed,
        status: 'planned',
        moved_count: 0,
      });
      const when = where.start != null ? `${shortDay(where.day)} ${fmtTime(where.start)}` : `${shortDay(where.day)}, needs a time`;
      const line = where.note ?? `${p.title} → ${when}`;
      return bumpNoteRef.current ? `${line}. ${bumpNoteRef.current}` : line;
    },
    [add, settings],
  );

  const addMany = useCallback(
    async (text: string, onDay?: string) => {
      const items = splitDump(text);
      const notes: string[] = [];
      for (const item of items) notes.push(await quickAdd(item, onDay));
      if (items.length === 1) setToast(notes[0]);
      else if (items.length > 1) setToast(`Added ${items.length}:\n${notes.join('\n')}`);
      return items.length;
    },
    [quickAdd],
  );

  const update = useCallback(
    (id: string, patch: Partial<Block>) =>
      guard(async () => {
        setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));
        await repo.update(id, patch);
      }),
    [repo, guard],
  );

  const remove = useCallback(
    (id: string) =>
      guard(async () => {
        setBlocks((bs) => bs.filter((b) => b.id !== id));
        await repo.remove(id);
      }),
    [repo, guard],
  );

  const moveToNextSlot = useCallback(
    async (id: string) => {
      const b = blocksRef.current.find((x) => x.id === id);
      if (!b) return null;
      const from = b.day < todayKey() ? addDays(todayKey(), 1) : addDays(b.day, 1);
      const slot = nextFreeSlot(blocksRef.current, from, b.duration_min, settings, 0, id);
      await update(id, {
        day: slot?.day ?? from,
        start_min: slot?.start ?? null,
        status: 'planned',
        moved_count: b.moved_count + 1,
      });
      return slot;
    },
    [settings, update],
  );

  const saveSettings = useCallback(
    (s: Settings) =>
      guard(async () => {
        setSettings(s);
        await repo.saveSettings(s);
      }),
    [repo, guard],
  );

  const categories = useMemo(() => resolveCategories(settings, blocks), [settings, blocks]);

  const value = useMemo<Store>(
    () => ({ blocks, categories, settings, loading, error, toast, setToast, quickAdd, addMany, add, update, remove, moveToNextSlot, saveSettings, reload }),
    [blocks, categories, settings, loading, error, toast, quickAdd, addMany, add, update, remove, moveToNextSlot, saveSettings, reload],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
