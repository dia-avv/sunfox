import { useState } from 'react';
import { useStore } from '../store';
import { styleFor } from '../categories';
import { addDays, dayMonth, fmtTime, shortDay, todayKey, weekStart } from '../dates';
import { Fox } from '../components/Fox';
import { ChevronLeft, ChevronRight, SlipIcon } from '../components/Icons';
import { daysSince, neglectDays, suggestSlot } from '../insights';

const hrs = (min: number) => {
  const h = min / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)}h`;
};

function Pips({ done, planned, target, color }: { done: number; planned: number; target: number; color: string }) {
  const n = Math.max(target, done + planned);
  return (
    <div className="pips">
      {Array.from({ length: n }, (_, i) => (
        <i
          key={i}
          style={
            i < done
              ? { background: color }
              : i < done + planned
                ? { background: color, opacity: 0.4 }
                : { border: `1.5px dashed ${color}` }
          }
        />
      ))}
    </div>
  );
}

export function Week() {
  const { blocks, settings, add, update, categories } = useStore();
  const today = todayKey();
  const [monday, setMonday] = useState(weekStart(today));
  const sunday = addDays(monday, 6);
  const inWeek = blocks.filter((b) => b.day >= monday && b.day <= sunday && b.status !== 'dropped');

  const taskCats = categories.filter((c) => c.kind === 'task');
  const protCats = categories.filter((c) => c.kind === 'protected');
  const isTask = (area: string) => !protCats.some((c) => c.id === area);
  const tasks = inWeek.filter((b) => isTask(b.area));
  const plannedMin = tasks.reduce((s, b) => s + b.duration_min, 0);
  const doneMin = tasks.filter((b) => b.status === 'done').reduce((s, b) => s + b.duration_min, 0);
  const byArea = taskCats.map((c) => ({
    a: c.id,
    min: tasks.filter((b) => b.area === c.id && b.status === 'done').reduce((s, b) => s + b.duration_min, 0),
  }));

  // The most neglected protected time with nothing planned ahead, relative to how often you want it.
  const warn = protCats
    .filter((c) => (c.target ?? 0) > 0 && !blocks.some((b) => b.area === c.id && b.status === 'planned' && b.day >= today))
    .map((c) => ({ c, gap: daysSince(blocks, (b) => b.area === c.id) }))
    .filter(({ c, gap }) => gap == null || gap >= neglectDays(c.target ?? 1))
    .sort((a, b) => (b.gap ?? 999) / neglectDays(b.c.target ?? 1) - (a.gap ?? 999) / neglectDays(a.c.target ?? 1))
    .map(({ c, gap }) => ({ c, text: gap == null ? `No ${c.name.toLowerCase()} logged yet.` : `No ${c.name.toLowerCase()} in ${gap} days.`, dur: c.duration ?? 120 }))[0];
  const slot = warn ? suggestSlot(blocks, settings, warn.dur) : null;

  const slipping = blocks
    .filter((b) => b.status === 'planned' && b.moved_count >= 2)
    .sort((a, b) => b.moved_count - a.moved_count)
    .slice(0, 3);

  return (
    <main className="screen">
      <div className="rings" aria-hidden="true" />
      <header className="head">
        <div>
          <div className="eyebrow">
            {dayMonth(monday)} – {dayMonth(sunday)}
          </div>
          <h1 className="h1-mid">Where your week went</h1>
        </div>
        <div className="week-nav">
          <button className="round ghost small" aria-label="Previous week" onClick={() => setMonday(addDays(monday, -7))}>
            <ChevronLeft />
          </button>
          <button className="round ghost small" aria-label="Next week" onClick={() => setMonday(addDays(monday, 7))}>
            <ChevronRight />
          </button>
        </div>
      </header>

      <section className="card">
        <div className="card-head">
          <h2>Tasks &amp; work</h2>
          <span>
            {hrs(plannedMin)} planned · {hrs(doneMin)} done
          </span>
        </div>
        <div className="stack" role="img" aria-label={byArea.map((x) => `${styleFor(x.a, categories).label} ${hrs(x.min)}`).join(', ')}>
          {doneMin ? byArea.filter((x) => x.min).map((x) => <span key={x.a} style={{ flex: x.min, background: styleFor(x.a, categories).dot }} />) : <span className="stack-empty" />}
        </div>
        <div className="legend">
          {byArea.map(({ a, min }) => (
            <span key={a}>
              <i style={min ? { background: styleFor(a, categories).dot } : { border: `1.5px solid ${styleFor(a, categories).dot}` }} />
              {styleFor(a, categories).label}
              <b className={!min ? 'zero' : ''}>{hrs(min)}</b>
            </span>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>People &amp; me</h2>
        {protCats.map((c) => {
          const these = inWeek.filter((b) => b.area === c.id);
          const done = these.filter((b) => b.status === 'done').length;
          const planned = these.filter((b) => b.status === 'planned').length;
          const target = c.target ?? 0;
          return (
            <div className="prow" key={c.id}>
              <span className="plabel">{c.name}</span>
              <Pips done={done} planned={planned} target={target} color={styleFor(c.id, categories).dot} />
              <span className={`pcount ${done + planned < target ? 'short' : ''}`}>
                {done} / {target}
              </span>
            </div>
          );
        })}
        {!protCats.length && <p className="hint">Add people or me time in Settings to track it here.</p>}
        <p className="hint">Solid = done, faded = planned, dashed = missing.</p>
      </section>

      {warn && (
        <div className="alert">
          <Fox size={44} mood="worried" />
          <p>
            <b>{warn.text}</b>
            {slot ? ` ${shortDay(slot.day)} ${fmtTime(slot.start)} is free.` : ' No free slot this week. Cut something.'}
          </p>
          {slot && (
            <button
              className="btn cream"
              onClick={() =>
                add({
                  title: warn.c.name,
                  area: warn.c.id,
                  who: null,
                  day: slot.day,
                  start_min: slot.start,
                  duration_min: warn.dur,
                  locked: true,
                  fixed: false,
                  status: 'planned',
                  moved_count: 0,
                })
              }
            >
              Lock it
            </button>
          )}
        </div>
      )}

      {slipping.map((b) => (
        <div className="slipline" key={b.id}>
          <SlipIcon />
          <span>
            <b>Keeps slipping:</b> {b.title}, moved {b.moved_count} times. Do it or drop it.
          </span>
          <button className="btn ghost small" onClick={() => update(b.id, { status: 'dropped' })}>
            Drop
          </button>
        </div>
      ))}
    </main>
  );
}
