'use strict';

const urlService = require('../services/urlService');
const analyticsService = require('../services/analyticsService');
const logger = require('../config/logger');

/**
 * POST /api/urls
 * Shortens a URL and returns the short code + short URL.
 */
const shortenUrl = async (req, res, next) => {
  try {
    const { url, customAlias, expiresInDays } = req.body;

    const urlDoc = await urlService.createShortUrl(url, {
      customAlias,
      expiresInDays: expiresInDays ? parseInt(expiresInDays, 10) : undefined,
    });

    logger.http(`POST /api/urls - Created short code: ${urlDoc.shortCode}`);

    return res.status(201).json({
      success: true,
      data: {
        shortCode: urlDoc.shortCode,
        shortUrl: urlDoc.shortUrl,
        originalUrl: urlDoc.originalUrl,
        expiresAt: urlDoc.expiresAt,
        createdAt: urlDoc.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /:shortCode
 * Redirects to the original URL and increments click count.
 */
const redirectUrl = async (req, res, next) => {
  try {
    const { shortCode } = req.params;

    const originalUrl = await urlService.getOriginalUrl(shortCode);

    // Fire-and-forget analytics — does NOT block the redirect
    analyticsService.incrementClickCount(shortCode).catch((err) =>
      logger.error('Analytics increment failed silently.', { error: err.message })
    );

    logger.http(`GET /${shortCode} -> ${originalUrl}`);
    return res.redirect(302, originalUrl);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/urls/:shortCode/stats
 * Returns analytics and metadata for a short URL.
 */
const getStats = async (req, res, next) => {
  try {
    const { shortCode } = req.params;
    const stats = await urlService.getUrlStats(shortCode);

    logger.http(`GET /api/urls/${shortCode}/stats`);

    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/urls/:shortCode
 * Soft-deletes (deactivates) a short URL.
 */
const deleteUrl = async (req, res, next) => {
  try {
    const { shortCode } = req.params;
    await urlService.deleteShortUrl(shortCode);

    logger.http(`DELETE /api/urls/${shortCode}`);

    return res.status(200).json({
      success: true,
      message: `Short URL "${shortCode}" has been deactivated.`,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { shortenUrl, redirectUrl, getStats, deleteUrl };
