import { v2 as cloudinary } from 'cloudinary';
import { env } from './env';

if (env.cloudinary.enabled) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

/** Upload an image buffer to Cloudinary and return its secure URL. */
export function uploadReceipt(buffer: Buffer, userId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `ledgr/${userId}/receipts`, resource_type: 'image' },
      (error, result) => {
        if (error || !result) reject(error ?? new Error('Upload failed'));
        else resolve(result.secure_url);
      },
    );
    stream.end(buffer);
  });
}
