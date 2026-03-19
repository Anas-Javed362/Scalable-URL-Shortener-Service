'use strict';

const { body, param } = require('express-validator');

/**
 * Validation rules for POST /api/urls (shorten URL)
 */
const validateShortenUrl = [
  body('url')
    .trim()
    .notEmpty()
    .withMessage('url is required.')
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('url must be a valid HTTP or HTTPS URL.'),

  body('customAlias')
    .optional()
    .trim()
    .isLength({ min: 3, max: 30 })
    .withMessage('customAlias must be between 3 and 30 characters.')
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('customAlias may only contain letters, numbers, hyphens, and underscores.'),

  body('expiresInDays')
    .optional()
    .isInt({ min: 1, max: 3650 })
    .withMessage('expiresInDays must be an integer between 1 and 3650.'),
];

/**
 * Validation rules for route params containing :shortCode
 */
const validateShortCode = [
  param('shortCode')
    .trim()
    .notEmpty()
    .withMessage('shortCode is required.')
    .isLength({ min: 1, max: 30 })
    .withMessage('shortCode must be between 1 and 30 characters.')
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('shortCode contains invalid characters.'),
];

module.exports = { validateShortenUrl, validateShortCode };
