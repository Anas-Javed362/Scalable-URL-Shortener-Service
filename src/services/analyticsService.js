'use strict';

const Url = require('../models/Url');
const cacheService = require('./cacheService');
const logger = require('../config/logger');

const CLICK_CACHE_KEY = (code) => `url:clicks:${code}`;
const FLUSH_THRESHOLD = 10; // flush to DB every N clicks per cache cycle

/**
 * Atomically increments the click count for a short URL.
 * Strategy:
 *  1. Increment the click counter in Redis (fast, atomic).
 *  2. Every FLUSH_THRESHOLD increments, flush the accumulated count to MongoDB.
 *     This batches writes and reduces DB load under high traffic.
 * @param {string} shortCode
 */
const incrementClickCount = async (shortCode) => {
  try {
    const cacheKey = CLICK_CACHE_KEY(shortCode);
    const newCount = await cacheService.incr(cacheKey);

    logger.debug(`Click count for "${shortCode}" incremented to ${newCount} (in-memory).`);

    // Flush accumulated clicks to MongoDB on threshold
    if (newCount !== null && newCount % FLUSH_THRESHOLD === 0) {
      await Url.findOneAndUpdate(
        { shortCode, isActive: true },
        { $inc: { clickCount: FLUSH_THRESHOLD } }
      );
      logger.debug(`Flushed ${FLUSH_THRESHOLD} clicks for "${shortCode}" to MongoDB.`);
    }
  } catch (err) {
    // Analytics failure is non-fatal — never block a redirect for this
    logger.error(`Failed to increment click count for "${shortCode}".`, { error: err.message });
  }
};

/**
 * Forces a full sync of the in-memory click counter to MongoDB.
 * Called on graceful shutdown to avoid losing partial counts.
 * @param {string} shortCode
 */
const flushClickCount = async (shortCode) => {
  try {
    const cacheKey = CLICK_CACHE_KEY(shortCode);
    const redis = require('../config/redis').getRedisClient();
    const pending = await redis.get(cacheKey);
    if (!pending) return;

    const pendingCount = parseInt(pending, 10);
    const remainder = pendingCount % FLUSH_THRESHOLD;
    if (remainder > 0) {
      await Url.findOneAndUpdate(
        { shortCode, isActive: true },
        { $inc: { clickCount: remainder } }
      );
      logger.info(`Flushed ${remainder} pending clicks for "${shortCode}" on shutdown.`);
    }
  } catch (err) {
    logger.error(`Failed to flush click count for "${shortCode}".`, { error: err.message });
  }
};

module.exports = { incrementClickCount, flushClickCount };
