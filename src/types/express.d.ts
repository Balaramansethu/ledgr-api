import 'express';

declare global {
  namespace Express {
    interface Request {
      /** Set by the auth middleware after verifying the session cookie. */
      userId?: string;
    }
  }
}

export {};
