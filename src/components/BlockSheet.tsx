import { useState } from 'react';
import type { Area, Block, Who } from '../types';
import { AREAS } from '../types';
import { fmtTime, parseTime, shortDay } from '../dates';
import { useStore } from '../store';

/** Bottom sheet to edit or delete one block. */
export function BlockSheet({ block, onClose }: { block: Block; onClose(): void }) {
  const { update, remove, moveToNextSlot, setToast } = useStore();
  const [title, setTitle] = useState(block.title);
  const [area, setArea] = useState<Area>(block.area);
  const [who, setWho] = useState<Who>(block.who);
  const [day, setDay] = useState(block.day);
  const [time, setTime] = useState(block.start_min != null ? fmtTime(block.start_min) : '');
  const [duration, setDuration] = useState(block.duration_min);
  const [locked, setLocked] = useState(block.locked);
  const [fixed, setFixed] = useState(block.fixed);

  const save = async () => {
    await update(block.id, {
      title: title.trim() || block.title,
      area,
      who: area === 'people' ? (who ?? 'friends') : null,
      day,
      start_min: time ? parseTime(time) : null,
      duration_min: Math.max(5, duration || 60),
      locked,
      fixed,
    });
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form
        className="sheet"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="sheet-handle" />
        <label className="field">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="field">
          <span>Area</span>
          <div className="chips">
            {(Object.keys(AREAS) as Area[]).map((a) => (
              <button
                type="button"
                key={a}
                className={`chip ${a === area ? 'on' : ''}`}
                style={a === area ? { background: AREAS[a].tint, color: AREAS[a].ink, borderColor: AREAS[a].dot } : undefined}
                onClick={() => {
                  setArea(a);
                  if (a === 'people' || a === 'me') setLocked(true);
                }}
              >
                {AREAS[a].label}
              </button>
            ))}
          </div>
        </div>
        {area === 'people' && (
          <div className="field">
            <span>With</span>
            <div className="chips">
              {(['him', 'friends'] as const).map((w) => (
                <button type="button" key={w} className={`chip ${who === w ? 'on dark' : ''}`} onClick={() => setWho(w)}>
                  {w === 'him' ? 'Him' : 'Friends'}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="field-row">
          <label className="field">
            <span>Day</span>
            <input type="date" value={day} onChange={(e) => setDay(e.target.value)} required />
          </label>
          <label className="field">
            <span>Start</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
          <label className="field">
            <span>Minutes</span>
            <input type="number" inputMode="numeric" min={5} step={15} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
          </label>
        </div>
        <div className="toggles">
          <label className="toggle">
            <input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} />
            <span>Locked: tasks can't take this time</span>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} />
            <span>Fixed (work shift, class)</span>
          </label>
        </div>
        <div className="sheet-actions">
          <button
            type="button"
            className="btn ghost danger"
            onClick={async () => {
              await remove(block.id);
              onClose();
            }}
          >
            Delete
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={async () => {
              const slot = await moveToNextSlot(block.id);
              setToast(slot ? `Moved to ${shortDay(slot.day)}, ${fmtTime(slot.start)}.` : 'No free slot found. Left unplaced.');
              onClose();
            }}
          >
            Move later
          </button>
          <button type="submit" className="btn primary">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
