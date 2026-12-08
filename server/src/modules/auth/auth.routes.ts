import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { UserModel } from '../../models/index.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from './auth.schemas.js';
import { getSessionUser, loginUser, registerUser } from './auth.service.js';
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies, verifyRefreshToken } from './tokens.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts. Try again in a few minutes.', code: 'RATE_LIMITED' } },
});

authRouter.post('/register', authLimiter, validate(registerSchema), async (_req, res) => {
  const user = await registerUser(res.locals.body as RegisterInput);
  setAuthCookies(res, { id: user.id, role: user.role, tokenVersion: 0 });
  res.status(201).json({ user: await getSessionUser(user.id) });
});

authRouter.post('/login', authLimiter, validate(loginSchema), async (_req, res) => {
  const user = await loginUser(res.locals.body as LoginInput);
  setAuthCookies(res, { id: user.id, role: user.role, tokenVersion: user.tokenVersion ?? 0 });
  res.json({ user: await getSessionUser(user.id) });
});

/** Issues a new access token from the refresh cookie. The client calls this when it gets TOKEN_EXPIRED. */
authRouter.post('/refresh', async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw AppError.unauthorized();

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    clearAuthCookies(res);
    throw AppError.unauthorized('Session expired, please sign in again');
  }

  const user = await UserModel.findById(payload.sub).select('+tokenVersion');
  if (!user || user.status === 'suspended' || (user.tokenVersion ?? 0) !== payload.v) {
    clearAuthCookies(res);
    throw AppError.unauthorized('Session expired, please sign in again');
  }

  setAuthCookies(res, { id: user.id, role: user.role, tokenVersion: user.tokenVersion ?? 0 });
  res.json({ user: await getSessionUser(user.id) });
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookies(res);
  res.json({ ok: true });
});

/** Signs the user out on every device. */
authRouter.post('/logout-all', requireAuth, async (req, res) => {
  await UserModel.updateOne({ _id: req.user!.id }, { $inc: { tokenVersion: 1 } });
  clearAuthCookies(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await getSessionUser(req.user!.id);
  if (!user) throw AppError.unauthorized();
  res.json({ user });
});
