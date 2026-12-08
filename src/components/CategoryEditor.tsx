import { useState } from 'react';
import { useStore } from '../store';
import { PALETTE, type Category, type PaletteKey } from '../types';
import { ChevronRight } from './Icons';

const COLORS = Object.keys(PALETTE) as PaletteKey[];

function Row({
  c,
  open,
  canDelete,
  onToggle,
  onChange,
  onDelete,
}: {
  c: Category;
  open: boolean;
  canDelete: boolean;
  onToggle(): void;
  onChange(patch: Partial<Category>): void;
  onDelete(): void;
}) {
  const p = PALETTE[c.color] ?? PALETTE.stone;
  const [kw, setKw] = useState(c.keywords.join(', '));
  return (
    <div className={`cat ${open ? 'open' : ''}`}>
      <div className="cat-row">
        <span className="cat-swatch" style={{ background: p.dot }} aria-hidden="true" />
        <label className="sr-only" htmlFor={`name-${c.id}`}>
          Name
        </label>
        <input id={`name-${c.id}`} className="cat-name" value={c.name} placeholder="Name, e.g. Gym" onChange={(e) => onChange({ name: e.target.value })} />
        {c.kind === 'protected' && (
          <div className="cat-target" aria-label={`${c.name || 'This'} per week`}>
            <button type="button" className="round ghost small" aria-label="Fewer per week" onClick={() => onChange({ target: Math.max(0, (c.target ?? 0) - 1) })}>
              −
            </button>
            <b>{c.target ?? 0}</b>
            <button type="button" className="round ghost small" aria-label="More per week" onClick={() => onChange({ target: Math.min(14, (c.target ?? 0) + 1) })}>
              +
            </button>
          </div>
        )}
        <button type="button" className="round ghost small cat-more" aria-expanded={open} aria-label={`Edit ${c.name || 'category'}`} onClick={onToggle}>
          <ChevronRight style={{ transform: open ? 'rotate(90deg)' : undefined, transition: 'transform .15s' }} />
        </button>
      </div>
      {open && (
        <div className="cat-body">
          <label className="field">
            <span>Words that put things here (comma-separated)</span>
            <input
              value={kw}
              placeholder="e.g. gym, workout, run"
              onChange={(e) => {
                setKw(e.target.value);
                onChange({ keywords: e.target.value.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean) });
              }}
            />
          </label>
          <div className="field">
            <span>Colour</span>
            <div className="swatches">
              {COLORS.map((k) => (
                <button
                  type="button"
                  key={k}
                  className={`swatch ${k === c.color ? 'on' : ''}`}
                  style={{ background: PALETTE[k].tint, borderColor: PALETTE[k].dot }}
                  aria-label={k}
                  aria-pressed={k === c.color}
                  onClick={() => onChange({ color: k })}
                />
              ))}
            </div>
          </div>
          <label className="field">
            <span>Default length (minutes)</span>
            <input
              type="number"
              inputMode="numeric"
              min={5}
              step={15}
              value={c.duration ?? (c.kind === 'protected' ? 120 : 60)}
              onChange={(e) => onChange({ duration: Math.max(5, Number(e.target.value) || 60) })}
            />
          </label>
          {c.kind === 'task' && (
            <label className="toggle">
              <input type="checkbox" checked={!!c.fixed} onChange={(e) => onChange({ fixed: e.target.checked })} />
              <span>Fixed times (shifts, classes): never auto-placed</span>
            </label>
          )}
          {canDelete && (
            <button type="button" className="btn ghost small danger" onClick={onDelete}>
              Delete {c.name || 'this'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function CategoryEditor() {
  const { categories, settings, saveSettings } = useStore();
  const [cats, setCats] = useState<Category[]>(categories);
  const [open, setOpen] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const change = (id: string, patch: Partial<Category>) => {
    setCats((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    setSaved(false);
  };
  const addNew = (kind: Category['kind']) => {
    const id = `c${Date.now().toString(36)}`;
    setCats((cs) => [...cs, { id, name: '', kind, color: kind === 'protected' ? 'rose' : 'sand', keywords: [], ...(kind === 'protected' ? { target: 1, duration: 120 } : {}) }]);
    setOpen(id);
    setSaved(false);
  };
  const remove = (id: string) => {
    setCats((cs) => cs.filter((c) => c.id !== id));
    setSaved(false);
  };
  const save = async () => {
    if (cats.some((c) => !c.name.trim())) return setErr('Every category needs a name.');
    if (!cats.some((c) => c.kind === 'task')) return setErr('Keep at least one task area.');
    setErr(null);
    await saveSettings({ ...settings, categories: cats.map((c) => ({ ...c, name: c.name.trim() })) });
    setSaved(true);
  };

  const prot = cats.filter((c) => c.kind === 'protected');
  const tasks = cats.filter((c) => c.kind === 'task');
  const row = (c: Category, canDelete: boolean) => (
    <Row
      key={c.id}
      c={c}
      open={open === c.id}
      canDelete={canDelete}
      onToggle={() => setOpen(open === c.id ? null : c.id)}
      onChange={(p) => change(c.id, p)}
      onDelete={() => remove(c.id)}
    />
  );

  return (
    <section className="card">
      <h2>What you make time for</h2>
      <p className="hint">Rename, add or delete anything. Words are what quick add listens for, e.g. "gym" puts "gym tomorrow" in Me time.</p>

      <div className="subhead">People &amp; me · locked, per week</div>
      {prot.map((c) => row(c, true))}
      <button type="button" className="btn ghost small" onClick={() => addNew('protected')}>
        + Add people or me time
      </button>

      <div className="subhead">Tasks</div>
      {tasks.map((c) => row(c, tasks.length > 1))}
      <button type="button" className="btn ghost small" onClick={() => addNew('task')}>
        + Add task area
      </button>

      {err && (
        <p className="hint" role="alert" style={{ color: 'var(--red)' }}>
          {err}
        </p>
      )}
      <button type="button" className="btn primary wide" onClick={save}>
        {saved ? 'Saved' : 'Save'}
      </button>
    </section>
  );
}
