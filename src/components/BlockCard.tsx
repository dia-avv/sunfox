import type { Block } from '../types';
import { AREAS } from '../types';
import { fmtDuration, fmtTime } from '../dates';
import { LockIcon } from './Icons';

/** Card height grows with duration so long blocks look long. */
const heightFor = (min: number) => Math.round(Math.min(190, Math.max(64, 40 + min * 0.55)));

export function BlockCard({
  block,
  now,
  onOpen,
  onToggleDone,
}: {
  block: Block;
  now: number | null; // minutes since midnight if this block is on today, else null
  onOpen(): void;
  onToggleDone(): void;
}) {
  const s = AREAS[block.area];
  const start = block.start_min;
  const end = start != null ? start + block.duration_min : null;
  const current = now != null && start != null && end != null && start <= now && now < end && block.status === 'planned';
  const kind =
    block.area === 'people'
      ? `People${block.who === 'him' ? ' · him' : block.who === 'friends' ? ' · friends' : ' · family'}`
      : block.fixed
        ? `${s.label} · fixed`
        : s.label;
  const range = start != null && end != null ? `${fmtTime(start)} – ${fmtTime(end)}` : 'Not placed';
  const sub = current ? `${fmtDuration(end! - now!)} left · ends ${fmtTime(end!)}` : `${range} · ${fmtDuration(block.duration_min)}`;
  const done = block.status === 'done';

  return (
    <div className={`row ${block.status} ${current ? 'current' : ''}`}>
      <div className="row-time" aria-hidden="true">
        <span>{start != null ? fmtTime(start) : '—'}</span>
        {end != null && <span className="end">{fmtTime(end)}</span>}
      </div>
      <button
        className={`block ${block.area === 'people' ? 'block-people' : ''}`}
        style={{ background: s.tint, color: s.ink, minHeight: start != null ? heightFor(block.duration_min) : 64 }}
        onClick={onOpen}
      >
        <span className="block-main">
          <span className="block-kind">
            {kind}
            {block.status === 'dropped' && ' · dropped'}
            {block.locked && <LockIcon className="lock-inline" />}
          </span>
          <span className="block-title">{block.title}</span>
          <span className="block-range">{sub}</span>
          {block.moved_count >= 2 && <span className="slip">moved {block.moved_count}×</span>}
        </span>
        {current && (
          <span className="progress" aria-hidden="true">
            <i style={{ height: `${Math.round(((now! - start!) / block.duration_min) * 100)}%` }} />
          </span>
        )}
      </button>
      <button
        className={`tick ${done ? 'on' : ''}`}
        style={{ borderColor: s.dot, background: done ? s.dot : 'transparent' }}
        aria-label={done ? `Mark ${block.title} not done` : `Mark ${block.title} done`}
        aria-pressed={done}
        onClick={onToggleDone}
      >
        {done && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFF8EE" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5L19 7" />
          </svg>
        )}
      </button>
    </div>
  );
}
