import dotenv from 'dotenv';
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:4000',
  webBaseUrl: process.env.WEB_BASE_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/easypay?schema=public',
  
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'easypay_default_access_secret_for_development_32_chars_min',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'easypay_default_refresh_secret_for_development_32_chars_min',
    accessExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
    refreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '200', 10),
    smsMaxRequests: parseInt(process.env.SMS_RATE_LIMIT_MAX_REQUESTS || '300', 10),
  },

  defaultCurrency: process.env.DEFAULT_CURRENCY || 'ETB',
  defaultCountry: process.env.DEFAULT_COUNTRY || 'ET',
};
