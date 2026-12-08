import jwt from 'jsonwebtoken';
import type { CookieOptions, Response } from 'express';
import { env, isProd } from '../../config/env.js';
import type { UserRole } from '../../models/index.js';

export const ACCESS_COOKIE = 'msu_at';
export const REFRESH_COOKIE = 'msu_rt';

const ACCESS_TTL_SEC = 15 * 60; // 15 minutes
const REFRESH_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

export interface AccessPayload {
  sub: string;
  role: UserRole;
}
interface RefreshPayload {
  sub: string;
  v: number; // tokenVersion
}

export function signAccessToken(payload: AccessPayload) {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: ACCESS_TTL_SEC });
}
export function signRefreshToken(payload: RefreshPayload) {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: REFRESH_TTL_SEC });
}
export function verifyAccessToken(token: string) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessPayload & jwt.JwtPayload;
}
export function verifyRefreshToken(token: string) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshPayload & jwt.JwtPayload;
}

const baseCookie: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax',
};

export function setAuthCookies(res: Response, user: { id: string; role: UserRole; tokenVersion: number }) {
  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = signRefreshToken({ sub: user.id, v: user.tokenVersion });
  res.cookie(ACCESS_COOKIE, accessToken, { ...baseCookie, maxAge: ACCESS_TTL_SEC * 1000, path: '/' });
  // Refresh cookie is only sent to the auth routes.
  res.cookie(REFRESH_COOKIE, refreshToken, { ...baseCookie, maxAge: REFRESH_TTL_SEC * 1000, path: '/api/auth' });
  return { accessToken, refreshToken };
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { ...baseCookie, path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...baseCookie, path: '/api/auth' });
}
