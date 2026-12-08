import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { fmtTime, parseTime } from '../dates';
import { supabase } from '../db';
import type { Settings as S } from '../types';
import { disablePush, enablePush, localTz, pushState, sendTestPush, type PushState } from '../push';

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

function AddMany() {
  const { addMany } = useStore();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const n = text.split(/\n/).filter((l) => l.trim()).length;
  return (
    <section className="card">
      <h2>Add many at once</h2>
      <p className="hint">One block per line, same format as quick add. Pasting several lines into the quick-add bar works too.</p>
      <label htmlFor="many" className="sr-only">Blocks, one per line</label>
      <textarea id="many" className="many" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={'School project wed 9:00 4h\nCWA wed 19:00 1h'} />
      <button
        className="btn primary wide"
        disabled={!n || busy}
        onClick={async () => {
          setBusy(true);
          await addMany(text);
          setText('');
          setBusy(false);
        }}
      >
        {busy ? 'Adding…' : n ? `Add ${n} block${n === 1 ? '' : 's'}` : 'Add'}
      </button>
    </section>
  );
}

function Reminders() {
  const { settings, saveSettings } = useStore();
  const [state, setState] = useState<PushState | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    pushState().then(setState);
  }, []);

  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true);
    setMsg(null);
    try {
      const out = await fn();
      if (out) setMsg(out);
    } catch (e) {
      setMsg((e as Error).message);
    }
    setState(await pushState());
    setBusy(false);
  };

  return (
    <section className="card">
      <h2>Check-in reminder</h2>
      {state === 'needs-install' && <p className="hint">On iPhone, reminders only work from the home-screen app: Safari → Share → Add to Home Screen, then open Sunfox from there.</p>}
      {state === 'unsupported' && <p className="hint">This browser can't do push notifications.</p>}
      {state === 'denied' && <p className="hint">Notifications are blocked. Allow them in your phone's Settings → Notifications → Sunfox, then come back.</p>}
      {state === 'off' && (
        <>
          <p className="hint">One ping at {settings.checkin_time} if you still have blocks to close. Nothing else.</p>
          <button
            className="btn primary wide"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await enablePush();
                await saveSettings({ ...settings, tz: localTz() });
                return 'Reminders on for this device.';
              })
            }
          >
            Turn on reminders
          </button>
        </>
      )}
      {state === 'on' && (
        <>
          <p className="hint">On for this device: one ping at {settings.checkin_time} ({settings.tz ?? localTz()}) if blocks are still open.</p>
          <div className="account">
            <button className="btn ghost small" disabled={busy} onClick={() => run(sendTestPush)}>
              Send a test
            </button>
            <button className="btn ghost small danger" disabled={busy} onClick={() => run(async () => { await disablePush(); return 'Reminders off for this device.'; })}>
              Turn off
            </button>
          </div>
        </>
      )}
      {msg && <p className="hint" role="status">{msg}</p>}
    </section>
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

      <AddMany />

      {supabase && <Reminders />}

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
