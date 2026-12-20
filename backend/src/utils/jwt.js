import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './appError.js';

const JWT_ISSUER = 'lucknow-college-finder-api';
const JWT_AUDIENCE = 'lucknow-college-finder-web';

const DURATION_UNITS_MS = Object.freeze({
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
  w: 7 * 24 * 60 * 60 * 1000,
});

export const parseDurationToMs = (duration) => {
  if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
    return duration * 1000;
  }

  const trimmed = String(duration || '').trim();
  const match = /^(\d+)([smhdw])$/i.exec(trimmed);
  if (match) {
    const amount = Number.parseInt(match[1], 10);
    const unit = match[2].toLowerCase();
    return amount * DURATION_UNITS_MS[unit];
  }

  const numericSeconds = Number.parseInt(trimmed, 10);
  if (!Number.isNaN(numericSeconds) && numericSeconds > 0 && /^\d+$/.test(trimmed)) {
    return numericSeconds * 1000;
  }

  return 7 * 24 * 60 * 60 * 1000;
};

const ensureJwtSecret = () => {
  if (!env.jwtSecret) {
    throw new AppError(
      'JWT_SECRET is not configured in environment variables.',
      500,
      'AUTH_CONFIG_ERROR'
    );
  }
};

export const signAuthToken = ({ userId, role }) => {
  ensureJwtSecret();

  return jwt.sign(
    {
      sub: userId.toString(),
      role,
    },
    env.jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }
  );
};

export const verifyAuthToken = (token) => {
  ensureJwtSecret();

  return jwt.verify(token, env.jwtSecret, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
};
