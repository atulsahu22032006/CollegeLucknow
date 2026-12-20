import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const tokensMatch = (cookieToken, headerToken) => {
  if (typeof cookieToken !== 'string' || typeof headerToken !== 'string') {
    return false;
  }

  const cookieBuf = Buffer.from(cookieToken, 'utf8');
  const headerBuf = Buffer.from(headerToken, 'utf8');

  if (cookieBuf.length === 0 || cookieBuf.length !== headerBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(cookieBuf, headerBuf);
};

// Protects cookie-authenticated state-changing requests via Origin check + Double-Submit Cookie.
export const verifyCsrf = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.get('origin');
  if (origin && !env.corsOrigins.includes(origin)) {
    return next(new AppError('Cross-site request origin is not allowed.', 403, 'CSRF_ORIGIN_INVALID'));
  }

  const csrfCookie = req.cookies?.[env.csrfCookieName];
  const csrfHeader = req.get('x-csrf-token');

  if (!tokensMatch(csrfCookie, csrfHeader)) {
    return next(
      new AppError('Missing or invalid CSRF token.', 403, 'CSRF_TOKEN_INVALID')
    );
  }

  return next();
};
