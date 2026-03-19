'use strict';

const rateLimit = require('express-rate-limit');
const logger = require('../config/logger');

/**
 * Rate limiter for the URL shorten endpoint.
 * Allows 100 requests per 15-minute window per IP.
 */
const shortenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,   // Return RateLimit-* headers
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests from this IP. Please try again after 15 minutes.',
  },
  handler: (req, res, next, options) => {
    logger.warn(`Rate limit exceeded for IP: ${req.ip}`);
    res.status(options.statusCode).json(options.message);
  },
  skip: (req) => process.env.NODE_ENV === 'test', // Skip in test env
});

/**
 * General API rate limiter (for all /api/* routes).
 * Allows 500 requests per 15-minute window per IP.
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many API requests from this IP. Please try again later.',
  },
  skip: (req) => process.env.NODE_ENV === 'test',
});

module.exports = { shortenLimiter, apiLimiter };
