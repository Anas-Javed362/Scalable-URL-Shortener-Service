'use strict';

require('dotenv').config();

const express = require('express');
const morgan = require('morgan');
const { apiLimiter } = require('./middleware/rateLimiter');
const { errorHandler } = require('./middleware/errorHandler');
const urlController = require('./controllers/urlController');
const { validateShortCode } = require('./middleware/validate');
const { handleValidationErrors } = require('./middleware/errorHandler');
const urlRoutes = require('./routes/urlRoutes');
const logger = require('./config/logger');

const app = express();

// ─── Core Middleware ──────────────────────────────────────────────────────────

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// HTTP request logging via morgan → Winston
const morganStream = { write: (message) => logger.http(message.trim()) };
app.use(morgan('combined', { stream: morganStream }));

// Security headers
app.disable('x-powered-by');

// ─── Health Check ─────────────────────────────────────────────────────────────

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// ─── API Routes ───────────────────────────────────────────────────────────────

app.use('/api/urls', apiLimiter, urlRoutes);

// ─── Redirect Route ───────────────────────────────────────────────────────────
// Must come after /api routes to avoid conflicts; handles /:shortCode

app.get(
  '/:shortCode',
  validateShortCode,
  handleValidationErrors,
  urlController.redirectUrl
);

// ─── 404 Handler ─────────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Route not found.' });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────

app.use(errorHandler);

module.exports = app;
