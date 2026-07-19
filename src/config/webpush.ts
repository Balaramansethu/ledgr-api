import webpush from 'web-push';
import { env } from './env';

if (env.vapid.enabled) {
  webpush.setVapidDetails(env.vapid.subject, env.vapid.publicKey, env.vapid.privateKey);
}

export interface PushTarget {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Send a push notification; resolves to false on a gone/expired subscription. */
export async function sendPush(target: PushTarget, payload: object): Promise<boolean> {
  try {
    await webpush.sendNotification(target, JSON.stringify(payload));
    return true;
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode;
    // 404/410 mean the subscription is dead and should be pruned by the caller.
    if (status === 404 || status === 410) return false;
    throw err;
  }
}

export { webpush };
