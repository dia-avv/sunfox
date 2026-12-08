import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Fox } from '../components/Fox';

export function Auth({ sb }: { sb: SupabaseClient }) {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setMsg(null);
    const { data, error } =
      mode === 'in'
        ? await sb.auth.signInWithPassword({ email, password })
        : await sb.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (mode === 'up' && !data.session) {
      setMsg('Check your email and tap the confirm link, then come back and sign in.');
      setMode('in');
    }
  };

  return (
    <main className="screen dark auth">
      <div className="rings rings-left" aria-hidden="true" />
      <div className="fox-badge dark big">
        <Fox size={84} label="Sunfox" />
      </div>
      <h1>Sunfox</h1>
      <p className="lede">Your time, with room for your people.</p>
      <form
        className="authform"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="field light">
          <span>Email</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field light">
          <span>Password</span>
          <input
            type="password"
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {msg && <p className="authmsg">{msg}</p>}
        <button className="btn gold wide" disabled={busy}>
          {busy ? '…' : mode === 'in' ? 'Sign in' : 'Create account'}
        </button>
        <button type="button" className="linkbtn" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? 'First time? Create an account' : 'Have an account? Sign in'}
        </button>
      </form>
    </main>
  );
}
