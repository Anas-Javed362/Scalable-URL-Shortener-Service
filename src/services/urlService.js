'use strict';

const Url = require('../models/Url');
const cacheService = require('./cacheService');
const { getNextId } = require('../utils/counter');
const { encode } = require('../utils/base62');
const logger = require('../config/logger');

const URL_CACHE_KEY = (code) => `url:code:${code}`;

/**
 * Creates a shortened URL.
 * Generates a unique ID from the atomic Redis counter, encodes it to Base62,
 * persists the mapping to MongoDB, and caches the result.
 *
 * @param {string} originalUrl - The long URL to shorten.
 * @param {Object} [options]
 * @param {string} [options.customAlias] - Optional custom short code alias.
 * @param {number} [options.expiresInDays] - Optional TTL in days.
 * @returns {Promise<Object>} The created Url document.
 */
const createShortUrl = async (originalUrl, options = {}) => {
  const { customAlias, expiresInDays } = options;

  let shortCode;

  if (customAlias) {
    // Check if alias is already taken
    const existing = await Url.findOne({ shortCode: customAlias, isActive: true });
    if (existing) {
      const error = new Error(`Custom alias "${customAlias}" is already in use.`);
      error.statusCode = 409;
      throw error;
    }
    shortCode = customAlias;
  } else {
    // Generate unique short code from counter + Base62
    const uniqueId = await getNextId();
    shortCode = encode(uniqueId);
  }

  const urlData = {
    shortCode,
    originalUrl,
  };

  if (expiresInDays) {
    urlData.expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
  }

  const urlDoc = await Url.create(urlData);
  logger.info(`Short URL created: ${shortCode} -> ${originalUrl}`);

  // Populate cache immediately
  await cacheService.set(URL_CACHE_KEY(shortCode), {
    originalUrl: urlDoc.originalUrl,
    isActive: urlDoc.isActive,
  });

  return urlDoc;
};

/**
 * Resolves a short code to its original URL.
 * Cache-first: checks Redis, falls back to MongoDB, repopulates cache on miss.
 *
 * @param {string} shortCode
 * @returns {Promise<string>} The original URL.
 * @throws Error (404) if not found or expired.
 */
const getOriginalUrl = async (shortCode) => {
  const cacheKey = URL_CACHE_KEY(shortCode);

  // 1. Check Redis cache
  const cached = await cacheService.get(cacheKey);
  if (cached) {
    if (!cached.isActive) {
      const err = new Error('Short URL has been deactivated.');
      err.statusCode = 410;
      throw err;
    }
    return cached.originalUrl;
  }

  // 2. Cache miss — query MongoDB
  const urlDoc = await Url.findOne({ shortCode });

  if (!urlDoc) {
    const err = new Error(`Short code "${shortCode}" not found.`);
    err.statusCode = 404;
    throw err;
  }

  if (!urlDoc.isActive) {
    const err = new Error('Short URL has been deactivated.');
    err.statusCode = 410;
    throw err;
  }

  if (urlDoc.expiresAt && urlDoc.expiresAt < new Date()) {
    const err = new Error('Short URL has expired.');
    err.statusCode = 410;
    throw err;
  }

  // 3. Repopulate cache
  await cacheService.set(cacheKey, {
    originalUrl: urlDoc.originalUrl,
    isActive: urlDoc.isActive,
  });

  return urlDoc.originalUrl;
};

/**
 * Retrieves full stats/analytics for a given short code.
 * @param {string} shortCode
 * @returns {Promise<Object>} Full Url document.
 */
const getUrlStats = async (shortCode) => {
  const urlDoc = await Url.findOne({ shortCode });

  if (!urlDoc) {
    const err = new Error(`Short code "${shortCode}" not found.`);
    err.statusCode = 404;
    throw err;
  }

  // Merge any pending in-memory click count
  const redis = require('../config/redis').getRedisClient();
  const pendingClicks = await redis.get(`url:clicks:${shortCode}`);
  const inMemoryClicks = pendingClicks ? parseInt(pendingClicks, 10) % 10 : 0;

  return {
    ...urlDoc.toJSON(),
    clickCount: urlDoc.clickCount + inMemoryClicks,
  };
};

/**
 * Soft-deletes a short URL by marking it inactive and evicting it from cache.
 * @param {string} shortCode
 * @returns {Promise<Object>} Updated Url document.
 */
const deleteShortUrl = async (shortCode) => {
  const urlDoc = await Url.findOneAndUpdate(
    { shortCode, isActive: true },
    { isActive: false },
    { new: true }
  );

  if (!urlDoc) {
    const err = new Error(`Short code "${shortCode}" not found or already deleted.`);
    err.statusCode = 404;
    throw err;
  }

  // Evict from cache
  await cacheService.del(URL_CACHE_KEY(shortCode));
  logger.info(`Short URL deleted: ${shortCode}`);

  return urlDoc;
};

module.exports = { createShortUrl, getOriginalUrl, getUrlStats, deleteShortUrl };
