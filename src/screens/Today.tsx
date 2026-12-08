import { useEffect, useState } from 'react';
import { useStore } from '../store';
import type { Block } from '../types';
import { styleFor } from '../categories';
import { addDays, dayMonth, fmtDuration, fmtTime, fromKey, nowMin, todayKey, weekStart, weekdayLong, WEEKDAYS_SHORT } from '../dates';
import { Fox } from '../components/Fox';
import { BlockCard } from '../components/BlockCard';
import { BlockSheet } from '../components/BlockSheet';
import { QuickAdd } from '../components/QuickAdd';
import { ChevronLeft, ChevronRight, MoonIcon } from '../components/Icons';
import { foxMood, needsCheckin } from '../insights';

export function Today({ onCheckin }: { onCheckin(): void }) {
  const { blocks, settings, update, categories } = useStore();
  const today = todayKey();
  const [day, setDay] = useState(today);
  const [editing, setEditing] = useState<Block | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 60_000); // keep "now" and "time left" fresh
    return () => clearInterval(id);
  }, []);

  const monday = weekStart(day);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const dayBlocks = blocks.filter((b) => b.day === day);
  const placed = dayBlocks.filter((b) => b.start_min != null).sort((a, b) => a.start_min! - b.start_min!);
  const unplaced = dayBlocks.filter((b) => b.start_min == null);
  const mood = foxMood(blocks, day, categories);
  const showCheckin = day === today && needsCheckin(blocks, settings);
  const now = day === today ? nowMin() : null;
  const toggle = (b: Block) => update(b.id, { status: b.status === 'done' ? 'planned' : 'done' });

  // Timeline: blocks, free gaps of 30 min or more, and a "now" line on today.
  type Item = { kind: 'block'; b: Block } | { kind: 'gap'; from: number; to: number } | { kind: 'now'; at: number };
  const items: Item[] = [];
  let cursor: number | null = null;
  let nowPlaced = now == null;
  const live = placed.filter((b) => b.status !== 'dropped');
  for (const b of placed) {
    const start = b.start_min!;
    if (!nowPlaced && now! < start) {
      if (cursor != null && start - cursor >= 30) items.push({ kind: 'gap', from: cursor, to: start });
      items.push({ kind: 'now', at: now! });
      nowPlaced = true;
      cursor = Math.max(cursor ?? 0, start);
    } else if (cursor != null && start - cursor >= 30 && b.status !== 'dropped') {
      items.push({ kind: 'gap', from: cursor, to: start });
    }
    items.push({ kind: 'block', b });
    if (!nowPlaced && now! < start + b.duration_min) nowPlaced = true; // inside this block: the card shows time left
    if (b.status !== 'dropped') cursor = Math.max(cursor ?? 0, start + b.duration_min);
  }
  if (!nowPlaced && live.length) items.push({ kind: 'now', at: now! });

  return (
    <main className="screen">
      <div className="rings" aria-hidden="true" />
      <header className="head">
        <div>
          <div className="eyebrow">{day === today ? `Today · ${weekdayLong(day)}` : weekdayLong(day)}</div>
          <h1>{dayMonth(day)}</h1>
        </div>
        <button className="fox-badge" onClick={() => setDay(today)} aria-label="Jump to today">
          <Fox size={44} mood={mood} />
        </button>
      </header>

      <div className="weekstrip">
        <button className="round ghost small" aria-label="Previous week" onClick={() => setDay(addDays(day, -7))}>
          <ChevronLeft />
        </button>
        <div className="days">
          {week.map((d, i) => {
            const dots = blocks.filter((b) => b.day === d && b.status !== 'dropped').slice(0, 4);
            return (
              <button key={d} className={`day ${d === day ? 'on' : ''} ${d === today ? 'is-today' : ''}`} onClick={() => setDay(d)} aria-pressed={d === day}>
                <span className="dname">{WEEKDAYS_SHORT[i]}</span>
                <span className="dnum">{fromKey(d).getDate()}</span>
                <span className="dots">
                  {dots.map((b) => (
                    <i key={b.id} style={{ background: d === day ? '#FFF8EE' : styleFor(b.area, categories).dot }} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <button className="round ghost small" aria-label="Next week" onClick={() => setDay(addDays(day, 7))}>
          <ChevronRight />
        </button>
      </div>

      {showCheckin && (
        <button className="note note-dark" onClick={onCheckin}>
          <MoonIcon />
          <span>Check-in time. One tap per block, under a minute.</span>
        </button>
      )}

      <section className="timeline" aria-label="Blocks">
        {items.map((it) =>
          it.kind === 'block' ? (
            <BlockCard key={it.b.id} block={it.b} now={now} onOpen={() => setEditing(it.b)} onToggleDone={() => toggle(it.b)} />
          ) : it.kind === 'gap' ? (
            <div key={`gap-${it.from}`} className="gap">
              Free {fmtTime(it.from)} – {fmtTime(it.to)} · {fmtDuration(it.to - it.from)}
            </div>
          ) : (
            <div key="now" className="nowline">
              <span>Now {fmtTime(it.at)}</span>
            </div>
          ),
        )}
        {unplaced.length > 0 && <div className="subhead">Not placed yet</div>}
        {unplaced.map((b) => (
          <BlockCard key={b.id} block={b} now={null} onOpen={() => setEditing(b)} onToggleDone={() => toggle(b)} />
        ))}
        {!dayBlocks.length && <p className="empty">Dump it below in your own words, e.g. "15th dec nail appointment at 14:00, it lasts an hour and a half. Call grandma tomorrow evening." Each sentence becomes a block.</p>}
      </section>

      <div className="dock">
        <QuickAdd day={day} />
      </div>
      {editing && <BlockSheet key={editing.id} block={editing} onClose={() => setEditing(null)} />}
    </main>
  );
}
