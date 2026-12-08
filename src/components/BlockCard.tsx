import type { Block } from '../types';
import { AREAS } from '../types';
import { fmtDuration, fmtTime } from '../dates';
import { LockIcon } from './Icons';

export function BlockCard({ block, onOpen }: { block: Block; onOpen(): void }) {
  const s = AREAS[block.area];
  const kind =
    block.area === 'people'
      ? `People${block.who === 'him' ? ' · him' : block.who === 'friends' ? ' · friends' : ''}`
      : block.fixed
        ? `${s.label} · fixed`
        : s.label;
  return (
    <div className={`row ${block.status}`}>
      <div className="row-time">{block.start_min != null ? fmtTime(block.start_min) : '—'}</div>
      <button
        className={`block ${block.area === 'people' ? 'block-people' : ''}`}
        style={{ background: s.tint, color: s.ink }}
        onClick={onOpen}
      >
        <span className="block-main">
          <span className="block-kind">
            {kind}
            {block.status === 'done' && ' · done'}
            {block.status === 'dropped' && ' · dropped'}
          </span>
          <span className="block-title">{block.title}</span>
        </span>
        <span className="block-side">
          {block.moved_count >= 2 && <span className="slip">moved {block.moved_count}×</span>}
          {block.locked ? <LockIcon aria-label="Locked" role="img" aria-hidden={false} /> : <span>{fmtDuration(block.duration_min)}</span>}
        </span>
      </button>
    </div>
  );
}
