import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import { uploadReceipt } from '../config/s3';
import { requireAuth, userId } from '../middleware/auth';
import { asyncHandler } from '../lib/http';
import { ApiError } from '../lib/errors';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB
  fileFilter: (_req, file, cb) => {
    cb(null, file.mimetype.startsWith('image/'));
  },
});

export const uploadsRouter = Router();
uploadsRouter.use(requireAuth);

/** Upload a receipt image → returns a hosted URL. */
uploadsRouter.post(
  '/receipt',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!env.s3.enabled) {
      throw new ApiError(503, 'Receipt uploads are not configured on this server');
    }
    if (!req.file) throw ApiError.badRequest('No image file provided');
    const url = await uploadReceipt(req.file.buffer, userId(req), req.file.mimetype);
    res.status(201).json({ url });
  }),
);
