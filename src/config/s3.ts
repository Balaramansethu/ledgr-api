import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { env } from './env';

let client: S3Client | null = null;

function getClient(): S3Client {
  if (!client) {
    client = new S3Client({
      region: env.s3.region,
      credentials: {
        accessKeyId: env.s3.accessKey,
        secretAccessKey: env.s3.secretKey,
      },
    });
  }
  return client;
}

const EXT_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
};

/**
 * Upload a receipt image to S3 and return its object URL.
 *
 * The returned URL is the virtual-hosted–style S3 URL; for it to render in the
 * browser the bucket must allow public reads (bucket policy) or sit behind a
 * CDN. Objects are keyed per-user so they can't collide.
 */
export async function uploadReceipt(
  buffer: Buffer,
  userId: string,
  contentType: string,
): Promise<string> {
  const ext = EXT_BY_TYPE[contentType] ?? 'bin';
  const key = `receipts/${userId}/${randomUUID()}.${ext}`;

  await getClient().send(
    new PutObjectCommand({
      Bucket: env.s3.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    }),
  );

  return `https://${env.s3.bucket}.s3.${env.s3.region}.amazonaws.com/${key}`;
}
