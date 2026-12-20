import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { parseDurationToMs } from './jwt.js';

const getBaseCookieOptions = () => ({
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
});

export const generateCsrfToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

export const setCsrfCookie = (res, csrfToken = generateCsrfToken()) => {
  const maxAge = parseDurationToMs(env.jwtExpiresIn);

  res.cookie(env.csrfCookieName, csrfToken, {
    ...getBaseCookieOptions(),
    httpOnly: false,
    path: '/',
    maxAge,
  });

  return csrfToken;
};

export const setAuthCookies = (res, token) => {
  const maxAge = parseDurationToMs(env.jwtExpiresIn);

  res.cookie(env.authCookieName, token, {
    ...getBaseCookieOptions(),
    httpOnly: true,
    path: '/api/v1',
    maxAge,
  });

  return setCsrfCookie(res);
};

export const clearAuthCookies = (res) => {
  const baseOptions = getBaseCookieOptions();

  res.clearCookie(env.authCookieName, {
    ...baseOptions,
    httpOnly: true,
    path: '/api/v1',
  });

  res.clearCookie(env.csrfCookieName, {
    ...baseOptions,
    httpOnly: false,
    path: '/',
  });
};
