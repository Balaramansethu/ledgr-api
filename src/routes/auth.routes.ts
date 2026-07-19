import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { loginSchema, registerSchema } from '@ledgr/shared';
import { User } from '../models/User';
import { validate } from '../middleware/validate';
import { requireAuth, userId } from '../middleware/auth';
import { asyncHandler } from '../lib/http';
import { ApiError } from '../lib/errors';
import { clearAuthCookie, setAuthCookie, signToken } from '../lib/jwt';
import { toUserDto } from '../lib/dto';

export const authRouter = Router();

authRouter.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { email, password, name } = req.body as {
      email: string;
      password: string;
      name: string;
    };
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) throw ApiError.conflict('An account with that email already exists');

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ email, passwordHash, name });

    setAuthCookie(res, signToken(user._id.toString()));
    res.status(201).json({ user: toUserDto(user) });
  }),
);

authRouter.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as { email: string; password: string };
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) throw ApiError.unauthorized('Incorrect email or password');

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw ApiError.unauthorized('Incorrect email or password');

    setAuthCookie(res, signToken(user._id.toString()));
    res.json({ user: toUserDto(user) });
  }),
);

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(userId(req));
    if (!user) throw ApiError.unauthorized();
    res.json({ user: toUserDto(user) });
  }),
);
