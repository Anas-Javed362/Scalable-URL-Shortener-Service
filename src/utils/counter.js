'use strict';

const { getRedisClient } = require('../config/redis');
const logger = require('../config/logger');

const COUNTER_KEY = 'url:global:counter';

/**
 * Returns the next unique integer ID by atomically incrementing a Redis counter.
 * On first call, seeds the counter with COUNTER_START from env.
 * @returns {Promise<BigInt>}
 */
const getNextId = async () => {
  const redis = getRedisClient();

  // Seed the counter on first use if it doesn't exist yet
  const start = parseInt(process.env.COUNTER_START || '100000', 10);
  await redis.setnx(COUNTER_KEY, start);

  const id = await redis.incr(COUNTER_KEY);
  logger.debug(`Counter incremented to: ${id}`);
  return BigInt(id);
};

module.exports = { getNextId };
