import type { NextFunction, Request, Response } from 'express';
import { User, toSafeUser } from '../models/User';
import { AppError } from '../utils/AppError';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt';

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw new AppError('Authentication required', 401);
    }

    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);
    if (!user) {
      throw new AppError('User account not found', 401);
    }

    req.user = toSafeUser(user);
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError('Invalid or expired session', 401));
  }
}
