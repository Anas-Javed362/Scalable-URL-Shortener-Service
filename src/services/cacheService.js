'use strict';

const { getRedisClient } = require('../config/redis');
const logger = require('../config/logger');

const DEFAULT_TTL = parseInt(process.env.CACHE_TTL || '86400', 10);

/**
 * Stores a value in Redis cache.
 * @param {string} key
 * @param {*} value - Will be JSON-serialized.
 * @param {number} [ttl=DEFAULT_TTL] - Expiry in seconds.
 */
const set = async (key, value, ttl = DEFAULT_TTL) => {
  try {
    const redis = getRedisClient();
    await redis.setex(key, ttl, JSON.stringify(value));
    logger.debug(`Cache SET: ${key} (TTL: ${ttl}s)`);
  } catch (err) {
    // Cache failures are non-fatal — log and continue
    logger.warn(`Cache SET failed for key "${key}".`, { error: err.message });
  }
};

/**
 * Retrieves and parses a value from Redis cache.
 * @param {string} key
 * @returns {Promise<*|null>} Parsed value or null on miss/error.
 */
const get = async (key) => {
  try {
    const redis = getRedisClient();
    const data = await redis.get(key);
    if (data === null) {
      logger.debug(`Cache MISS: ${key}`);
      return null;
    }
    logger.debug(`Cache HIT: ${key}`);
    return JSON.parse(data);
  } catch (err) {
    logger.warn(`Cache GET failed for key "${key}".`, { error: err.message });
    return null;
  }
};

/**
 * Deletes a key from Redis cache.
 * @param {string} key
 */
const del = async (key) => {
  try {
    const redis = getRedisClient();
    await redis.del(key);
    logger.debug(`Cache DEL: ${key}`);
  } catch (err) {
    logger.warn(`Cache DEL failed for key "${key}".`, { error: err.message });
  }
};

/**
 * Increments a numeric counter in Redis by 1.
 * @param {string} key
 * @returns {Promise<number>} New value after increment.
 */
const incr = async (key) => {
  try {
    const redis = getRedisClient();
    return await redis.incr(key);
  } catch (err) {
    logger.warn(`Cache INCR failed for key "${key}".`, { error: err.message });
    return null;
  }
};

module.exports = { set, get, del, incr };
