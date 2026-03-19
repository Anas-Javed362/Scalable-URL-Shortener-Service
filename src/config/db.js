'use strict';

const mongoose = require('mongoose');
const logger = require('./logger');

const MAX_RETRIES = 5;
const RETRY_INTERVAL_MS = 5000;

/**
 * Connects to MongoDB with exponential backoff retry logic.
 */
const connectDB = async (retries = MAX_RETRIES) => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    logger.info(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    if (retries > 0) {
      logger.warn(
        `MongoDB connection failed. Retrying in ${RETRY_INTERVAL_MS / 1000}s... (${retries} retries left)`
      );
      await new Promise((res) => setTimeout(res, RETRY_INTERVAL_MS));
      return connectDB(retries - 1);
    }
    logger.error('MongoDB connection failed after maximum retries.', { error: error.message });
    process.exit(1);
  }
};

mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB disconnected.');
});

mongoose.connection.on('reconnected', () => {
  logger.info('MongoDB reconnected.');
});

module.exports = connectDB;
