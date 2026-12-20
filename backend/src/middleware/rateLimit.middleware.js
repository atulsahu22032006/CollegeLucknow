import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { sendError } from '../utils/apiResponse.js';

const createLimitHandler = (message) => (_req, res) => {
  return sendError(res, {
    statusCode: 429,
    code: 'RATE_LIMITED',
    message,
  });
};

// General baseline limit across /api/v1 (skips /health for uptime probes).
export const apiLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: env.rateLimitMaxRequests,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => req.path === '/health' || req.path === '/health/',
  handler: createLimitHandler('Too many requests. Please slow down and try again later.'),
});

// Stricter limit for login/registration to slow credential stuffing & brute-force attempts.
export const authLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: env.authRateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: createLimitHandler(
    'Too many authentication attempts. Please try again after a few minutes.'
  ),
});
