import type { RequestHandler, Response } from 'express';
import type { Config } from '../../../config/env.js';
import type { authService } from '../services/auth-service.js';
import { REFRESH_MS } from '../services/auth-service.js';
import { AppError } from '../../../shared/errors/app-error.js';
const COOKIE = 'sweety_refresh';
export function authController(service: ReturnType<typeof authService>, config: Config) {
  const cookie = {
    httpOnly: true,
    secure: config.COOKIE_SECURE,
    sameSite: 'strict' as const,
    path: '/api/auth',
  };
  const send = (res: Response, data: Awaited<ReturnType<typeof service.login>>, status = 200) => {
    const { refreshToken, ...body } = data;
    res
      .cookie(COOKIE, refreshToken, { ...cookie, maxAge: REFRESH_MS })
      .status(status)
      .json(body);
  };
  const register: RequestHandler = async (req, res) =>
    send(res, await service.register(res.locals.body), 201);
  const login: RequestHandler = async (req, res) => send(res, await service.login(res.locals.body));
  const refresh: RequestHandler = async (req, res) => {
    const token = req.cookies[COOKIE];
    if (typeof token !== 'string') throw new AppError(401, 'Session expired. Log in again.');
    send(res, await service.rotate(token));
  };
  const logout: RequestHandler = async (req, res) => {
    await service.logout(req.cookies[COOKIE]);
    res.clearCookie(COOKIE, cookie).sendStatus(204);
  };
  const me: RequestHandler = async (req, res) => {
    res.json({ user: await service.user(res.locals.userId) });
  };
  return { register, login, refresh, logout, me };
}
