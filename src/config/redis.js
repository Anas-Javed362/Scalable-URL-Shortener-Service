'use strict';

const Redis = require('ioredis');
const logger = require('./logger');

let client = null;

/**
 * Returns a singleton Redis client, creating it if it doesn't exist.
 */
const getRedisClient = () => {
  if (client) return client;

  client = new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    retryStrategy(times) {
      const delay = Math.min(times * 200, 5000); // exponential backoff capped at 5s
      logger.warn(`Redis retry attempt ${times}. Retrying in ${delay}ms...`);
      return delay;
    },
  });

  client.on('connect', () => logger.info('Redis client connected.'));
  client.on('ready', () => logger.info('Redis client ready.'));
  client.on('error', (err) => logger.error('Redis client error.', { error: err.message }));
  client.on('close', () => logger.warn('Redis connection closed.'));
  client.on('reconnecting', () => logger.warn('Redis client reconnecting...'));

  return client;
};

/**
 * Disconnects the Redis client gracefully.
 */
const disconnectRedis = async () => {
  if (client) {
    await client.quit();
    client = null;
    logger.info('Redis client disconnected gracefully.');
  }
};

module.exports = { getRedisClient, disconnectRedis };
