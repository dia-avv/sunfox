// Shared helpers for the push functions. Public values only; secrets come from Netlify env vars.
import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://cakgwrrwlnqhhzxqzltw.supabase.co';
export const VAPID_PUBLIC_KEY = 'BADjHWnaPjUyxA8gfDmx5vj6e6mhVx0iHsFD_Gn0Zi_gEgbeqWEcJoagsL9cL0BcOel2UVOznOD2yTN1MxJLw1g';

/** Service client + configured web-push, or an error string if env vars are missing. */
export function setup() {
  const secret = Netlify.env.get('SUPABASE_SECRET_KEY');
  const vapidPrivate = Netlify.env.get('VAPID_PRIVATE_KEY');
  if (!secret || !vapidPrivate) return { error: 'Missing SUPABASE_SECRET_KEY or VAPID_PRIVATE_KEY in Netlify env vars' };
  webpush.setVapidDetails('https://sunfox2.netlify.app', VAPID_PUBLIC_KEY, vapidPrivate);
  const sb = createClient(SUPABASE_URL, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  return { sb };
}

/** Sends one payload to every subscription of a user. Removes dead subscriptions. Returns how many went out. */
export async function sendToUser(sb, userId, payload) {
  const { data: subs, error } = await sb.from('push_subscriptions').select('endpoint,p256dh,auth').eq('user_id', userId);
  if (error) throw new Error(error.message);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600 });
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        await sb.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
      } else {
        console.error('push failed', e.statusCode, e.body ?? e.message);
      }
    }
  }
  return sent;
}

/** Local date (YYYY-MM-DD) and minutes since midnight in a time zone. */
export function localNow(tz, now = new Date()) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  } catch {
    return localNow('Europe/Copenhagen', now);
  }
  const get = (t) => parts.find((p) => p.type === t).value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}
