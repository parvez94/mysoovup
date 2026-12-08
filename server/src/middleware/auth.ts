import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError.js';
import { ACCESS_COOKIE, verifyAccessToken } from '../modules/auth/tokens.js';
import type { UserRole } from '../models/index.js';

export interface AuthUser {
  id: string;
  role: UserRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function readToken(req: Parameters<RequestHandler>[0]): string | undefined {
  // Web app uses an httpOnly cookie; mobile apps can send "Authorization: Bearer <token>".
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[ACCESS_COOKIE];
}

/** Sets req.user when a valid token is present; never fails. */
export const optionalAuth: RequestHandler = (req, _res, next) => {
  const token = readToken(req);
  if (token) {
    try {
      const p = verifyAccessToken(token);
      req.user = { id: p.sub, role: p.role };
    } catch {
      /* expired or invalid: treat as signed out */
    }
  }
  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = readToken(req);
  if (!token) return next(AppError.unauthorized());
  try {
    const p = verifyAccessToken(token);
    req.user = { id: p.sub, role: p.role };
    next();
  } catch {
    next(new AppError(401, 'Session expired', 'TOKEN_EXPIRED'));
  }
};

/** Use after requireAuth. Admins pass every role check. */
export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(AppError.unauthorized());
    if (req.user.role === 'admin' || roles.includes(req.user.role)) return next();
    next(AppError.forbidden());
  };
}
