import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/db.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getHealthStatus = (_req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'API is healthy.',
    data: {
      status: 'ok',
      service: 'lucknow-college-finder-api',
      environment: env.nodeEnv,
      uptimeSeconds: Number(process.uptime().toFixed(2)),
      timestamp: new Date().toISOString(),
      database: {
        status: getDatabaseStatus(),
      },
    },
  });
};
