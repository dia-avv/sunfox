import { useMemo, useState } from 'react';
import { useStore } from '../store';
import type { Block, Status } from '../types';
import { styleFor } from '../categories';
import { fmtTime, shortDay } from '../dates';
import { Fox } from '../components/Fox';
import { ArrowRight } from '../components/Icons';
import { checkinDay } from '../insights';

export function CheckIn({ onDone }: { onDone(): void }) {
  const { blocks, update, moveToNextSlot, categories } = useStore();
  const day = useMemo(checkinDay, []);
  // Snapshot of the day's blocks so moved ones stay visible here.
  const [snapshot] = useState<Block[]>(() =>
    blocks.filter((b) => b.day === day).sort((a, b) => (a.start_min ?? 9999) - (b.start_min ?? 9999)),
  );
  const [moved, setMoved] = useState<Record<string, string>>({});

  const current = (id: string) => blocks.find((b) => b.id === id);

  const setStatus = async (orig: Block, status: Status) => {
    const now = current(orig.id);
    if (!now) return;
    if (moved[orig.id]) {
      // undo the move first
      setMoved(({ [orig.id]: _gone, ...rest }) => rest);
      await update(orig.id, { day: orig.day, start_min: orig.start_min, moved_count: orig.moved_count, status });
      return;
    }
    await update(orig.id, { status: now.status === status ? 'planned' : status });
  };

  const move = async (orig: Block) => {
    if (moved[orig.id]) return;
    const slot = await moveToNextSlot(orig.id);
    setMoved((m) => ({ ...m, [orig.id]: slot ? `${shortDay(slot.day)}, ${fmtTime(slot.start)}` : 'unplaced (no free slot)' }));
  };

  const states = snapshot.map((b) => (moved[b.id] ? 'moved' : (current(b.id)?.status ?? 'planned')));
  const count = (s: string) => states.filter((x) => x === s).length;
  const left = count('planned');

  return (
    <main className="screen dark">
      <div className="rings rings-left" aria-hidden="true" />
      <header className="head head-left">
        <div className="fox-badge dark">
          <Fox size={50} mood="sleepy" />
        </div>
        <div>
          <div className="eyebrow gold">{shortDay(day)}</div>
          <h1 className="h1-small">Close the day</h1>
        </div>
      </header>
      <p className="lede">One tap per block. Moved stuff goes to the next free slot, never into locked time.</p>

      <section className="checklist">
        {!snapshot.length && <p className="lede">Nothing was planned. Nothing to close.</p>}
        {snapshot.map((orig) => {
          const b = current(orig.id) ?? orig;
          const state = moved[orig.id] ? 'moved' : b.status;
          return (
            <div key={orig.id} className="check">
              <div className="check-head">
                <i className="dot" style={{ background: styleFor(b.area, categories).dot }} />
                <div>
                  <div className="block-kind muted">
                    {styleFor(b.area, categories).label}
                    {orig.start_min != null && ` · ${fmtTime(orig.start_min)}`}
                  </div>
                  <div className="block-title">{b.title}</div>
                </div>
              </div>
              <div className="seg">
                <button className={state === 'done' ? 'on-done' : ''} aria-pressed={state === 'done'} onClick={() => setStatus(orig, 'done')}>
                  Done
                </button>
                <button className={state === 'moved' ? 'on-move' : ''} aria-pressed={state === 'moved'} onClick={() => move(orig)}>
                  Move
                </button>
                <button className={state === 'dropped' ? 'on-drop' : ''} aria-pressed={state === 'dropped'} onClick={() => setStatus(orig, 'dropped')}>
                  Drop
                </button>
              </div>
              {moved[orig.id] && <div className="moved-note">→ moved to {moved[orig.id]}</div>}
            </div>
          );
        })}
      </section>

      <div className="dock">
        <div className="summary">
          {count('done')} done · {count('moved')} moved · {count('dropped')} dropped
          {left ? ` · ${left} left to tap` : ''}
        </div>
        <button className="btn gold wide" onClick={onDone}>
          Done for today <ArrowRight />
        </button>
      </div>
    </main>
  );
}
