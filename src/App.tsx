import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { localRepo, supabase, supabaseRepo } from './db';
import { StoreProvider, useStore } from './store';
import { TabBar, type Tab } from './components/TabBar';
import { Today } from './screens/Today';
import { CheckIn } from './screens/CheckIn';
import { Week } from './screens/Week';
import { Settings } from './screens/Settings';
import { Auth } from './screens/Auth';
import { Fox } from './components/Fox';
import { needsCheckin } from './insights';
import { localTz } from './push';

const TABS: Tab[] = ['today', 'checkin', 'week', 'settings'];
const readHash = (): Tab => {
  const h = window.location.hash.slice(1) as Tab;
  return TABS.includes(h) ? h : 'today';
};

function Shell({ email }: { email?: string }) {
  const { loading, error, toast, setToast, blocks, settings, reload, saveSettings } = useStore();
  const [tab, setTab] = useState<Tab>(readHash);

  // Travelling? Keep the reminder on local time.
  useEffect(() => {
    if (!loading && settings.tz && settings.tz !== localTz()) saveSettings({ ...settings, tz: localTz() });
  }, [loading, settings, saveSettings]);

  useEffect(() => {
    const onHash = () => setTab(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (t: Tab) => {
    if (window.location.hash !== `#${t}`) history.replaceState(null, '', `#${t}`);
    setTab(t);
    window.scrollTo(0, 0);
  };

  if (loading)
    return (
      <div className="loading">
        <Fox size={64} mood="sleepy" label="Loading" />
      </div>
    );

  return (
    <div className="app">
      {error && (
        <div className="banner" role="alert">
          Can't reach your data: {error}{' '}
          <button className="linkbtn" onClick={reload}>
            Retry
          </button>
        </div>
      )}
      {tab === 'today' && <Today onCheckin={() => go('checkin')} />}
      {tab === 'checkin' && <CheckIn key={blocks.length ? 'ready' : 'empty'} onDone={() => go('week')} />}
      {tab === 'week' && <Week />}
      {tab === 'settings' && <Settings email={email} />}
      {toast && (
        <button className="toast" role="status" onClick={() => setToast(null)}>
          {toast}
        </button>
      )}
      <TabBar tab={tab} onTab={go} badge={needsCheckin(blocks, settings)} />
    </div>
  );
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  const repo = useMemo(() => (supabase ? (userId ? supabaseRepo(supabase) : null) : localRepo()), [userId]);

  if (!ready)
    return (
      <div className="loading">
        <Fox size={64} mood="sleepy" label="Loading" />
      </div>
    );
  if (supabase && !session) return <Auth sb={supabase} />;
  if (!repo) return null;

  return (
    <StoreProvider key={userId ?? 'local'} repo={repo}>
      <Shell email={session?.user.email} />
    </StoreProvider>
  );
}
