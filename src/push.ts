import { supabase } from './db';

const VAPID_PUBLIC_KEY = 'BADjHWnaPjUyxA8gfDmx5vj6e6mhVx0iHsFD_Gn0Zi_gEgbeqWEcJoagsL9cL0BcOel2UVOznOD2yTN1MxJLw1g';

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export const localTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Copenhagen';

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function pushState(): Promise<PushState> {
  if (!supabase) return 'unsupported';
  if (isIOS() && !isStandalone()) return 'needs-install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

/** Asks for permission, subscribes this device and saves it. Throws with a readable message. */
export async function enablePush(): Promise<void> {
  if (!supabase) throw new Error('Sync is off, so reminders are off.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notifications were not allowed. Turn them on in Settings → Notifications → Sunfox.');
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
  const json = sub.toJSON();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Not signed in.');
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert({ endpoint: sub.endpoint, user_id: u.user.id, p256dh: json.keys?.p256dh, auth: json.keys?.auth }, { onConflict: 'endpoint' });
  if (error) throw new Error(error.message);
}

export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase?.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}

export async function sendTestPush(): Promise<string> {
  if (!supabase) throw new Error('Sync is off.');
  const { data } = await supabase.auth.getSession();
  const res = await fetch('/api/push-test', { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Test failed (${res.status})`);
  return 'Sent. It should pop up in a few seconds.';
}
