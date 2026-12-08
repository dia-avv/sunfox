import { useState } from 'react';
import { useStore } from '../store';
import { fmtTime, parseTime } from '../dates';
import { supabase } from '../db';
import type { Settings as S } from '../types';

function Stepper({ label, value, onChange }: { label: string; value: number; onChange(v: number): void }) {
  return (
    <div className="stepper">
      <span>{label}</span>
      <div>
        <button type="button" className="round ghost small" aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(0, value - 1))}>
          −
        </button>
        <b aria-live="polite">{value}</b>
        <button type="button" className="round ghost small" aria-label={`More ${label}`} onClick={() => onChange(Math.min(14, value + 1))}>
          +
        </button>
      </div>
    </div>
  );
}

export function Settings({ email }: { email?: string }) {
  const { settings, saveSettings } = useStore();
  const [s, setS] = useState<S>(settings);
  const [saved, setSaved] = useState(false);
  const set = (patch: Partial<S>) => {
    setS((x) => ({ ...x, ...patch }));
    setSaved(false);
  };

  return (
    <main className="screen">
      <header className="head">
        <div>
          <div className="eyebrow">Sunfox</div>
          <h1 className="h1-mid">Settings</h1>
        </div>
      </header>

      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          await saveSettings(s);
          setSaved(true);
        }}
      >
        <h2>Weekly targets</h2>
        <Stepper label="Blocks with him" value={s.targets.him} onChange={(v) => set({ targets: { ...s.targets, him: v } })} />
        <Stepper label="Friend blocks" value={s.targets.friends} onChange={(v) => set({ targets: { ...s.targets, friends: v } })} />
        <Stepper label="Me-time blocks" value={s.targets.me} onChange={(v) => set({ targets: { ...s.targets, me: v } })} />

        <h2 className="mt">Your day</h2>
        <div className="field-row">
          <label className="field">
            <span>Day starts</span>
            <input type="time" value={fmtTime(s.day_start)} onChange={(e) => set({ day_start: parseTime(e.target.value) ?? s.day_start })} />
          </label>
          <label className="field">
            <span>Day ends</span>
            <input type="time" value={fmtTime(s.day_end)} onChange={(e) => set({ day_end: parseTime(e.target.value) ?? s.day_end })} />
          </label>
          <label className="field">
            <span>Check-in</span>
            <input type="time" value={s.checkin_time} onChange={(e) => set({ checkin_time: e.target.value })} />
          </label>
        </div>
        <p className="hint">Auto-scheduling only uses time between day start and day end.</p>
        <button className="btn primary wide" type="submit">
          {saved ? 'Saved' : 'Save'}
        </button>
      </form>

      <section className="card">
        <h2>Quick-add cheat sheet</h2>
        <ul className="cheats">
          <li><code>Athlio login bug 2h fri</code> → Athlio, next free slot Friday</li>
          <li><code>Perron 16:00 3.5h tue</code> → fixed work shift</li>
          <li><code>dinner with him sat 19:00</code> → locked people time</li>
          <li><code>coffee with friends thu 11:30 1h</code> → locked friend time</li>
          <li><code>nap 1h today 13:30</code> → locked me time</li>
          <li><code>laundry 1h15 thu 13:00</code> → life admin</li>
        </ul>
        <p className="hint">Words: athlio, icon, school/class, portfolio/project, perron/cwa/work, him/bf, friends, nap/gym, pack/laundry/cook. Add "lock" to protect anything.</p>
      </section>

      <section className="card">
        <h2>On your phone</h2>
        <p className="hint">Safari → Share → Add to Home Screen. It then opens full screen like an app.</p>
        {supabase ? (
          <div className="account">
            <span>{email}</span>
            <button className="btn ghost small" onClick={() => supabase!.auth.signOut()}>
              Sign out
            </button>
          </div>
        ) : (
          <p className="hint">Sync is off: data stays on this device.</p>
        )}
      </section>
    </main>
  );
}
