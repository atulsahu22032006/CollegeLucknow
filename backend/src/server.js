import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import dns from 'dns';
//Change dns
dns.setServers(["1.1.1.1", "8.8.8.8"])

let server;

const startServer = async () => {
  try {
    if (env.mongodbUri) {
      await connectDatabase();
    } else if (env.isProduction) {
      throw new Error('MONGODB_URI is required in production.');
    } else {
      console.warn(
        'Warning: MONGODB_URI is not set. Starting server without a MongoDB connection.'
      );
    }

    server = app.listen(env.port, () => {
      console.log(
        `Lucknow College Finder API running on port ${env.port} (${env.nodeEnv})`
      );
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error(`Error during shutdown: ${error.message}`);
    process.exit(1);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
