import { useState } from 'react';
import type { Area, Block } from '../types';
import { styleFor } from '../categories';
import { fmtTime, parseTime, shortDay } from '../dates';
import { useStore } from '../store';

/** Bottom sheet to edit or delete one block. */
export function BlockSheet({ block, onClose }: { block: Block; onClose(): void }) {
  const { update, remove, moveToNextSlot, setToast, categories } = useStore();
  const [title, setTitle] = useState(block.title);
  const [area, setArea] = useState<Area>(block.area);
  const [day, setDay] = useState(block.day);
  const [time, setTime] = useState(block.start_min != null ? fmtTime(block.start_min) : '');
  const [duration, setDuration] = useState(block.duration_min);
  const [locked, setLocked] = useState(block.locked);
  const [fixed, setFixed] = useState(block.fixed);

  const save = async () => {
    await update(block.id, {
      title: title.trim() || block.title,
      area,
      who: null,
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
          <span>Category</span>
          <div className="chips">
            {(categories.some((c) => c.id === block.area) ? categories : [...categories, { id: block.area, name: 'Other', kind: 'task' as const }]).map((c) => {
              const st = styleFor(c.id, categories);
              const on = c.id === area;
              return (
                <button
                  type="button"
                  key={c.id}
                  className={`chip ${on ? 'on' : ''}`}
                  style={on ? { background: st.tint, color: st.ink, borderColor: st.dot } : undefined}
                  onClick={() => {
                    setArea(c.id as Area);
                    if (c.kind === 'protected') setLocked(true);
                  }}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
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
