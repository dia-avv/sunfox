import { useState } from 'react';
import { useStore } from '../store';
import { AREAS, type Block } from '../types';
import { addDays, dayMonth, fromKey, todayKey, weekStart, weekdayLong, WEEKDAYS_SHORT } from '../dates';
import { Fox } from '../components/Fox';
import { BlockCard } from '../components/BlockCard';
import { BlockSheet } from '../components/BlockSheet';
import { QuickAdd } from '../components/QuickAdd';
import { ChevronLeft, ChevronRight, MoonIcon } from '../components/Icons';
import { foxLine, needsCheckin } from '../insights';

export function Today({ onCheckin }: { onCheckin(): void }) {
  const { blocks, settings } = useStore();
  const today = todayKey();
  const [day, setDay] = useState(today);
  const [editing, setEditing] = useState<Block | null>(null);

  const monday = weekStart(day);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const dayBlocks = blocks.filter((b) => b.day === day);
  const placed = dayBlocks.filter((b) => b.start_min != null).sort((a, b) => a.start_min! - b.start_min!);
  const unplaced = dayBlocks.filter((b) => b.start_min == null);
  const line = foxLine(blocks, day);
  const showCheckin = day === today && needsCheckin(blocks, settings);

  return (
    <main className="screen">
      <div className="rings" aria-hidden="true" />
      <header className="head">
        <div>
          <div className="eyebrow">{day === today ? `Today · ${weekdayLong(day)}` : weekdayLong(day)}</div>
          <h1>{dayMonth(day)}</h1>
        </div>
        <button className="fox-badge" onClick={() => setDay(today)} aria-label="Jump to today">
          <Fox size={44} mood={line.mood} />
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
                    <i key={b.id} style={{ background: d === day ? '#FFF8EE' : AREAS[b.area].dot }} />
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

      {showCheckin ? (
        <button className="note note-dark" onClick={onCheckin}>
          <MoonIcon />
          <span>Check-in time. One tap per block, under a minute.</span>
        </button>
      ) : (
        <p className="note">{line.text}</p>
      )}

      <section className="timeline" aria-label="Blocks">
        {placed.map((b) => (
          <BlockCard key={b.id} block={b} onOpen={() => setEditing(b)} />
        ))}
        {unplaced.length > 0 && <div className="subhead">Not placed yet</div>}
        {unplaced.map((b) => (
          <BlockCard key={b.id} block={b} onOpen={() => setEditing(b)} />
        ))}
        {!dayBlocks.length && <p className="empty">Type below, e.g. "Athlio login bug 2h", "Perron 16:00 3.5h" or "dinner with him 19:00".</p>}
      </section>

      <div className="dock">
        <QuickAdd day={day} />
      </div>
      {editing && <BlockSheet key={editing.id} block={editing} onClose={() => setEditing(null)} />}
    </main>
  );
}
