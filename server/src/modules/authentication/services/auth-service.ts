import { randomUUID, createHash } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { Config } from '../../../config/env.js';
import type { Database } from '../../../database/db.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { User } from '../entities/user.js';
import * as model from '../models/auth-model.js';
export const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export function authService(db: Database, config: Config) {
  const createAccessToken = (user: User) =>
    jwt.sign({ type: 'access', role: user.role }, config.JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      subject: user.id,
      issuer: 'sweety',
      audience: 'sweety-api',
      expiresIn: '15m',
    });
  const createRefreshToken = (user: User, sessionId: string) =>
    jwt.sign({ type: 'refresh', sid: sessionId }, config.JWT_REFRESH_SECRET, {
      algorithm: 'HS256',
      subject: user.id,
      jwtid: randomUUID(),
      issuer: 'sweety',
      audience: 'sweety-refresh',
      expiresIn: '7d',
    });
  function verifyRefresh(token: string) {
    try {
      const claims = jwt.verify(token, config.JWT_REFRESH_SECRET, {
        algorithms: ['HS256'],
        issuer: 'sweety',
        audience: 'sweety-refresh',
      });
      if (
        typeof claims === 'string' ||
        claims.type !== 'refresh' ||
        typeof claims.sid !== 'string' ||
        typeof claims.sub !== 'string'
      )
        throw Error();
      return { sessionId: claims.sid, userId: claims.sub };
    } catch {
      throw new AppError(401, 'Session expired. Log in again.');
    }
  }
  const buildSession = (user: User, refreshToken: string) => ({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    accessToken: createAccessToken(user),
    refreshToken,
  });
  return {
    async register(input: { name: string; email: string; password: string }) {
      const user: User = {
        id: randomUUID(),
        name: input.name,
        email: input.email,
        role: 'patient',
      };
      const sessionId = randomUUID();
      const token = createRefreshToken(user, sessionId);
      const created = await model.registerWithSession(
        db,
        user,
        await bcrypt.hash(input.password, 12),
        sessionId,
        hashToken(token),
        new Date(Date.now() + REFRESH_MS)
      );
      return buildSession(created, token);
    },
    async login(input: { email: string; password: string }) {
      const user = await model.findByEmail(db, input.email);
      // Dummy bcrypt hash equalizes the verification cost for unknown users.
      const valid = await bcrypt.compare(
        input.password,
        user?.password_hash ?? '$2b$12$C6UzMDM.H6dfI/f/IKcEeO9.PBYL9sx7Ixr4Lb2K0c72b8m7bPj7e'
      );
      if (!user || !valid) throw new AppError(401, 'Invalid email or password.');
      const sessionId = randomUUID();
      const token = createRefreshToken(user, sessionId);
      await model.createSession(
        db,
        sessionId,
        user.id,
        hashToken(token),
        new Date(Date.now() + REFRESH_MS)
      );
      return buildSession(user, token);
    },
    async rotate(token: string) {
      const claims = verifyRefresh(token);
      const user = await model.findUser(db, claims.userId);
      if (!user) throw new AppError(401, 'Session expired. Log in again.');
      const nextToken = createRefreshToken(user, claims.sessionId);
      // Only the current token hash may rotate the session; concurrent reuse is rejected.
      if (
        !(await model.rotateSession(
          db,
          claims.sessionId,
          claims.userId,
          hashToken(token),
          hashToken(nextToken),
          new Date(Date.now() + REFRESH_MS)
        ))
      )
        throw new AppError(401, 'Session expired. Log in again.');
      return buildSession(user, nextToken);
    },
    async logout(token: string | undefined) {
      if (!token) return;
      let claims;
      try {
        claims = verifyRefresh(token);
      } catch {
        return;
      }
      await model.revokeSession(db, claims.sessionId, hashToken(token));
    },
    async user(id: string) {
      const user = await model.findUser(db, id);
      if (!user) throw new AppError(401, 'User not found.');
      return user;
    },
  };
}
