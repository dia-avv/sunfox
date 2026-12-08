// POST /api/push-test with the signed-in user's Supabase access token → sends a test push to their devices.
import { sendToUser, setup } from '../lib/push.mjs';

export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const { sb, error } = setup();
  if (error) return Response.json({ error }, { status: 500 });

  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data, error: authError } = await sb.auth.getUser(token);
  if (authError || !data.user) return Response.json({ error: 'Not signed in' }, { status: 401 });

  try {
    const sent = await sendToUser(sb, data.user.id, { title: 'Sunfox', body: 'Reminders work. See you at check-in.', url: '/#today' });
    if (!sent) return Response.json({ error: 'No device subscribed yet' }, { status: 404 });
    return Response.json({ sent });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
};

export const config = { path: '/api/push-test' };
