'use strict';

require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');
const { getRedisClient, disconnectRedis } = require('./config/redis');
const logger = require('./config/logger');

const PORT = parseInt(process.env.PORT || '3000', 10);

let server;

/**
 * Bootstraps the application:
 *  1. Connect to MongoDB
 *  2. Warm up Redis connection
 *  3. Start the HTTP server
 */
const start = async () => {
  try {
    await connectDB();
    getRedisClient(); // warm up Redis connection

    server = app.listen(PORT, () => {
      logger.info(`🚀 Server running on http://0.0.0.0:${PORT} [${process.env.NODE_ENV}]`);
    });
  } catch (err) {
    logger.error('Fatal error during startup.', { error: err.message, stack: err.stack });
    process.exit(1);
  }
};

/**
 * Graceful shutdown handler.
 * Closes HTTP server, disconnects from MongoDB and Redis cleanly.
 */
const shutdown = async (signal) => {
  logger.info(`Received ${signal}. Initiating graceful shutdown...`);

  // Stop accepting new connections
  server.close(async () => {
    logger.info('HTTP server closed.');

    try {
      const mongoose = require('mongoose');
      await mongoose.connection.close();
      logger.info('MongoDB connection closed.');

      await disconnectRedis();
    } catch (err) {
      logger.error('Error during shutdown.', { error: err.message });
    }

    logger.info('Graceful shutdown complete.');
    process.exit(0);
  });

  // Force shutdown after 10 seconds if graceful shutdown hangs
  setTimeout(() => {
    logger.error('Graceful shutdown timed out. Forcing exit.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection.', { reason: String(reason) });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception.', { error: err.message, stack: err.stack });
  process.exit(1);
});

start();
