import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { User, toSafeUser } from '../models/User';
import { AppError } from '../utils/AppError';
import { clearAuthCookie, setAuthCookie, signAuthToken } from '../utils/jwt';
import type { LoginInput, RegisterInput } from '../validators/authValidators';

const BCRYPT_ROUNDS = 12;

export async function register(
  req: Request<unknown, unknown, RegisterInput>,
  res: Response,
): Promise<void> {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ name, email, passwordHash });

  const token = signAuthToken(user._id.toString());
  setAuthCookie(res, token);

  res.status(201).json({ user: toSafeUser(user) });
}

export async function login(
  req: Request<unknown, unknown, LoginInput>,
  res: Response,
): Promise<void> {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signAuthToken(user._id.toString());
  setAuthCookie(res, token);

  res.status(200).json({ user: toSafeUser(user) });
}

export function logout(_req: Request, res: Response): void {
  clearAuthCookie(res);
  res.status(200).json({ message: 'Logged out' });
}

export function me(req: Request, res: Response): void {
  if (!req.user) {
    throw new AppError('Authentication required', 401);
  }
  res.status(200).json({ user: req.user });
}
