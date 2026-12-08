import { useState } from 'react';
import { useStore } from '../store';
import { AREAS, TASK_AREAS, type Area, type Block } from '../types';
import { addDays, dayMonth, fmtTime, shortDay, todayKey, weekStart } from '../dates';
import { Fox } from '../components/Fox';
import { ChevronLeft, ChevronRight, SlipIcon } from '../components/Icons';
import { daysSince, isFriends, isHim, isMe, suggestSlot } from '../insights';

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
  const { blocks, settings, add, update } = useStore();
  const today = todayKey();
  const [monday, setMonday] = useState(weekStart(today));
  const sunday = addDays(monday, 6);
  const inWeek = blocks.filter((b) => b.day >= monday && b.day <= sunday && b.status !== 'dropped');

  const tasks = inWeek.filter((b) => TASK_AREAS.includes(b.area));
  const plannedMin = tasks.reduce((s, b) => s + b.duration_min, 0);
  const doneMin = tasks.filter((b) => b.status === 'done').reduce((s, b) => s + b.duration_min, 0);
  const byArea = TASK_AREAS.map((a) => ({
    a,
    min: tasks.filter((b) => b.area === a && b.status === 'done').reduce((s, b) => s + b.duration_min, 0),
  }));

  const people: { label: string; pred: (b: Block) => boolean; target: number; color: string }[] = [
    { label: 'Him', pred: isHim, target: settings.targets.him, color: '#B33A3A' },
    { label: 'Friends', pred: isFriends, target: settings.targets.friends, color: '#B33A3A' },
    { label: 'Me', pred: isMe, target: settings.targets.me, color: '#D9822B' },
  ];

  const friendsGap = daysSince(blocks, isFriends);
  const meGap = daysSince(blocks, isMe);
  const friendsPlanned = blocks.some((b) => isFriends(b) && b.status === 'planned' && b.day >= today);
  const mePlanned = blocks.some((b) => isMe(b) && b.status === 'planned' && b.day >= today);
  const warn =
    !friendsPlanned && (friendsGap == null || friendsGap >= 7)
      ? { kind: 'friends' as const, text: friendsGap == null ? 'No friend time logged yet.' : `No friend time in ${friendsGap} days.`, dur: 120 }
      : !mePlanned && (meGap == null || meGap >= 5)
        ? { kind: 'me' as const, text: meGap == null ? 'No me time logged yet.' : `No me time in ${meGap} days.`, dur: 60 }
        : null;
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
        <div className="stack" role="img" aria-label={byArea.map((x) => `${AREAS[x.a].label} ${hrs(x.min)}`).join(', ')}>
          {doneMin ? byArea.filter((x) => x.min).map((x) => <span key={x.a} style={{ flex: x.min, background: AREAS[x.a].dot }} />) : <span className="stack-empty" />}
        </div>
        <div className="legend">
          {byArea.map(({ a, min }) => (
            <span key={a}>
              <i style={min ? { background: AREAS[a as Area].dot } : { border: `1.5px solid ${AREAS[a as Area].dot}` }} />
              {AREAS[a as Area].label}
              <b className={!min ? 'zero' : ''}>{hrs(min)}</b>
            </span>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>People &amp; me</h2>
        {people.map((p) => {
          const these = inWeek.filter(p.pred);
          const done = these.filter((b) => b.status === 'done').length;
          const planned = these.filter((b) => b.status === 'planned').length;
          return (
            <div className="prow" key={p.label}>
              <span className="plabel">{p.label}</span>
              <Pips done={done} planned={planned} target={p.target} color={p.color} />
              <span className={`pcount ${done + planned < p.target ? 'short' : ''}`}>
                {done} / {p.target}
              </span>
            </div>
          );
        })}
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
                  title: warn.kind === 'friends' ? 'Friend time' : 'Me time',
                  area: warn.kind === 'friends' ? 'people' : 'me',
                  who: warn.kind === 'friends' ? 'friends' : null,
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
