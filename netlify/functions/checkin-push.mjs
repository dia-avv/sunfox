// Every 15 minutes: anyone whose check-in time has arrived (in their own time zone)
// and who still has planned blocks today gets one push. Max one per day.
import { localNow, sendToUser, setup } from '../lib/push.mjs';

export default async () => {
  const { sb, error } = setup();
  if (error) {
    console.error(error);
    return;
  }
  const { data: rows, error: e } = await sb.from('settings').select('user_id,checkin_time,tz,last_push_day');
  if (e) {
    console.error(e.message);
    return;
  }
  for (const s of rows ?? []) {
    const { date, minutes } = localNow(s.tz || 'Europe/Copenhagen');
    const [h, m] = String(s.checkin_time || '21:30').split(':').map(Number);
    const target = h * 60 + m;
    // one-hour window so a late or skipped run still catches it; last_push_day stops repeats
    if (minutes < target || minutes >= target + 60 || s.last_push_day === date) continue;

    const { count } = await sb
      .from('blocks')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', s.user_id)
      .eq('day', date)
      .eq('status', 'planned');
    if (!count) continue;

    const sent = await sendToUser(sb, s.user_id, {
      title: 'Close the day',
      body: `${count} block${count === 1 ? '' : 's'} to tap. Under a minute.`,
      url: '/#checkin',
    });
    if (sent) await sb.from('settings').update({ last_push_day: date }).eq('user_id', s.user_id);
  }
};

// Runs every 15 minutes (UTC cron, but the check-in time is compared in each person's own time zone).
export const config = { schedule: '*/15 * * * *' };
