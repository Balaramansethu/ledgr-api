import { User } from '../models/User';
import { PushSubscription } from '../models/PushSubscription';
import { env } from '../config/env';
import { sendPush } from '../config/webpush';
import { localDayKey, localParts, offsetForTimezone } from '../lib/datetime';

// In-memory dedupe so a reminder fires at most once per user per local day.
const sentToday = new Set<string>();
let lastResetKey = '';

function resetDailyIfNeeded(now: Date): void {
  const key = now.toISOString().slice(0, 10);
  if (key !== lastResetKey) {
    sentToday.clear();
    lastResetKey = key;
  }
}

/** Send the daily reminder to any user whose local clock now matches their reminderTime. */
export async function checkAndSendReminders(now: Date = new Date()): Promise<number> {
  if (!env.vapid.enabled) return 0;
  resetDailyIfNeeded(now);

  const users = await User.find({ 'settings.reminderEnabled': true })
    .select('_id settings')
    .lean();

  let sent = 0;
  for (const user of users) {
    const tz = (user.settings?.timezone as string | undefined) ?? 'UTC';
    const reminderTime = (user.settings?.reminderTime as string | undefined) ?? '20:00';
    const offset = offsetForTimezone(tz, now);
    const parts = localParts(now, offset);
    const hhmm = `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;

    if (hhmm !== reminderTime) continue;

    const dedupeKey = `${user._id.toString()}:${localDayKey(now, offset)}`;
    if (sentToday.has(dedupeKey)) continue;
    sentToday.add(dedupeKey);

    const subs = await PushSubscription.find({ userId: user._id }).lean();
    for (const sub of subs) {
      if (!sub.keys) continue;
      const alive = await sendPush(
        { endpoint: sub.endpoint, keys: sub.keys },
        {
          title: 'Ledgr',
          body: "Don't forget to log today's expenses.",
        },
      ).catch(() => true);
      if (!alive) {
        await PushSubscription.deleteOne({ _id: sub._id });
      } else {
        sent++;
      }
    }
  }
  return sent;
}
