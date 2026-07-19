import cron from 'node-cron';
import { processAllRecurring } from '../services/recurring.service';
import { checkAndSendReminders } from './reminders.cron';

/**
 * Start the in-process scheduler:
 *  - recurring auto-log: hourly (catches any timezone's midnight rollover)
 *  - daily reminders: every minute (fires when a user's local HH:mm matches)
 */
export function startCron(): void {
  cron.schedule('0 * * * *', () => {
    processAllRecurring().catch((err) => console.error('[cron] recurring failed', err));
  });

  cron.schedule('* * * * *', () => {
    checkAndSendReminders().catch((err) => console.error('[cron] reminders failed', err));
  });

  // Run the recurring pass once at boot so nothing is missed after downtime.
  processAllRecurring().catch((err) => console.error('[cron] recurring boot pass failed', err));
}
