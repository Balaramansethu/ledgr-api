import 'dotenv/config';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string, fallback = ''): string {
  return process.env[name] ?? fallback;
}

function bool(name: string, fallback = false): boolean {
  const v = process.env[name];
  if (v === undefined) return fallback;
  return v === 'true' || v === '1';
}

export const env = {
  port: Number.parseInt(process.env.PORT ?? '4000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: (process.env.NODE_ENV ?? 'development') === 'production',
  corsOrigins: optional('CORS_ORIGIN', 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  mongoUri: required('MONGODB_URI', 'mongodb+srv://baalaaraman:root@library-app.rt4hcke.mongodb.net/?appName=library-app'),

  jwtSecret: required('JWT_SECRET', 'dev-insecure-secret-change-me'),
  jwtExpiresIn: optional('JWT_EXPIRES_IN', '30d'),
  cookieSecure: bool('COOKIE_SECURE', false),
  cookieDomain: optional('COOKIE_DOMAIN'),

  s3: {
    bucket: optional('BUCKET_NAME'),
    region: optional('BUCKET_REGION'),
    accessKey: optional('BUCKET_ACCESS_KEY'),
    secretKey: optional('BUCKET_SECRET_KEY'),
    get enabled() {
      return Boolean(this.bucket && this.region && this.accessKey && this.secretKey);
    },
  },

  vapid: {
    publicKey: optional('VAPID_PUBLIC_KEY'),
    privateKey: optional('VAPID_PRIVATE_KEY'),
    subject: optional('VAPID_SUBJECT', 'mailto:admin@ledgr.app'),
    get enabled() {
      return Boolean(this.publicKey && this.privateKey);
    },
  },

  enableCron: bool('ENABLE_CRON', true),
} as const;

export const COOKIE_NAME = 'ledgr_token';
