'use strict';

const mongoose = require('mongoose');

const urlSchema = new mongoose.Schema(
  {
    shortCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    originalUrl: {
      type: String,
      required: true,
      trim: true,
    },
    clickCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Optional future-proofing: custom short code alias
    customAlias: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    // Optional TTL: if set, the URL will expire after this date
    expiresAt: {
      type: Date,
      default: null,
      index: { expireAfterSeconds: 0, sparse: true },
    },
    // Soft delete flag
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt
    versionKey: false,
  }
);

// Compound index: used for listing active URLs efficiently
urlSchema.index({ isActive: 1, createdAt: -1 });

/**
 * Returns the full short URL combining the base URL and the short code.
 */
urlSchema.virtual('shortUrl').get(function () {
  return `${process.env.BASE_URL}/${this.shortCode}`;
});

urlSchema.set('toJSON', { virtuals: true });
urlSchema.set('toObject', { virtuals: true });

const Url = mongoose.model('Url', urlSchema);

module.exports = Url;
