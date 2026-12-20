import 'dotenv/config';

const parsePort = (value) => {
  const port = Number.parseInt(value, 10);
  if (Number.isNaN(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT value: "${value}". Must be an integer between 1 and 65535.`);
  }
  return port;
};

const parseCorsOrigins = (value) => {
  if (!value) {
    return ['http://localhost:5173'];
  }

  return value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const parseSameSite = (value) => {
  const normalized = (value || 'lax').trim().toLowerCase();
  if (!['lax', 'strict', 'none'].includes(normalized)) {
    throw new Error(`Invalid COOKIE_SAME_SITE value: "${value}". Must be lax, strict, or none.`);
  }
  return normalized;
};

const parsePositiveInt = (value, fallback, min = 1) => {
  const parsed = Number.parseInt(value || String(fallback), 10);
  if (Number.isNaN(parsed) || parsed < min) {
    return fallback;
  }
  return parsed;
};

const parseTrustProxy = (value, isProduction) => {
  if (value === undefined || value === '') {
    return isProduction ? 1 : false;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === 'false' || normalized === '0') return false;
  if (normalized === 'true') return 1;
  const num = Number.parseInt(normalized, 10);
  return Number.isNaN(num) ? false : num;
};

const nodeEnv = process.env.NODE_ENV?.trim() || 'development';
const isProduction = nodeEnv === 'production';
const cookieSameSite = parseSameSite(process.env.COOKIE_SAME_SITE);
const cookieSecureEnv = process.env.COOKIE_SECURE?.trim().toLowerCase();
const cookieSecure =
  cookieSecureEnv === 'true'
    ? true
    : cookieSecureEnv === 'false'
      ? false
      : isProduction || cookieSameSite === 'none';

if (cookieSameSite === 'none' && !cookieSecure) {
  throw new Error('COOKIE_SECURE must be true when COOKIE_SAME_SITE is set to "none".');
}

const jwtSecret = process.env.JWT_SECRET?.trim() || '';
if (isProduction && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.');
}

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  isDevelopment: nodeEnv === 'development',
  port: parsePort(process.env.PORT?.trim() || '5000'),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY, isProduction),
  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN?.trim()),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  authCookieName: process.env.AUTH_COOKIE_NAME?.trim() || 'lcf_auth',
  csrfCookieName: process.env.CSRF_COOKIE_NAME?.trim() || 'lcf_csrf',
  cookieSameSite,
  cookieSecure,
  bcryptSaltRounds: parsePositiveInt(process.env.BCRYPT_SALT_ROUNDS, 12, 10),
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000, 1000),
  rateLimitMaxRequests: parsePositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, 300, 1),
  authRateLimitMax: parsePositiveInt(process.env.AUTH_RATE_LIMIT_MAX, 15, 1),
});
