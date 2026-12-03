import rateLimit from 'express-rate-limit';
import { config } from '../config';

export const generalRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
    },
  },
});

export const smsIngestionRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute window
  max: config.rateLimit.smsMaxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'SMS ingestion rate limit exceeded.',
    },
  },
});

export const checkoutEvidenceLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minute window
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many payment verification attempts. Please wait a few minutes before trying again.',
    },
  },
});
