'use strict';

const express = require('express');
const router = express.Router();

const urlController = require('../controllers/urlController');
const { validateShortenUrl, validateShortCode } = require('../middleware/validate');
const { handleValidationErrors } = require('../middleware/errorHandler');
const { shortenLimiter } = require('../middleware/rateLimiter');

// ─── URL Management ────────────────────────────────────────────────────────────

/**
 * @route   POST /api/urls
 * @desc    Shorten a URL
 * @access  Public
 */
router.post(
  '/',
  shortenLimiter,
  validateShortenUrl,
  handleValidationErrors,
  urlController.shortenUrl
);

/**
 * @route   GET /api/urls/:shortCode/stats
 * @desc    Get analytics/stats for a short URL
 * @access  Public
 */
router.get(
  '/:shortCode/stats',
  validateShortCode,
  handleValidationErrors,
  urlController.getStats
);

/**
 * @route   DELETE /api/urls/:shortCode
 * @desc    Soft-delete (deactivate) a short URL
 * @access  Public
 */
router.delete(
  '/:shortCode',
  validateShortCode,
  handleValidationErrors,
  urlController.deleteUrl
);

module.exports = router;
