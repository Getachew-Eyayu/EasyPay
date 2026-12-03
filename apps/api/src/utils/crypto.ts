import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function hashStringSha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/**
 * Generates an API key with format: ep_[env]_[randomHex32]
 * e.g., ep_test_a1b2c3d4... or ep_live_a1b2c3d4...
 */
export function generateApiKey(environment: 'SANDBOX' | 'PRODUCTION'): {
  apiKey: string;
  keyPrefix: string;
  keyHash: string;
} {
  const envPrefix = environment === 'SANDBOX' ? 'test' : 'live';
  const randomBytes = crypto.randomBytes(24).toString('hex');
  const apiKey = `ep_${envPrefix}_${randomBytes}`;
  const keyPrefix = apiKey.substring(0, 12);
  const keyHash = hashStringSha256(apiKey);

  return { apiKey, keyPrefix, keyHash };
}

/**
 * Generates a high-entropy secret token for Webhook endpoints
 * Format: whsec_[randomHex24]
 */
export function generateWebhookSecret(): {
  secret: string;
  secretPrefix: string;
  secretHash: string;
} {
  const random = crypto.randomBytes(24).toString('hex');
  const secret = `whsec_${random}`;
  const secretPrefix = secret.substring(0, 10);
  const secretHash = hashStringSha256(secret);

  return { secret, secretPrefix, secretHash };
}

/**
 * Calculates HMAC-SHA256 signature for webhooks
 * Signature = hmac_sha256(timestamp + "." + payload, secret)
 */
export function calculateWebhookSignature(payload: string, secret: string, timestamp: number): string {
  const message = `${timestamp}.${payload}`;
  return crypto.createHmac('sha256', secret).update(message).digest('hex');
}

/**
 * Timing-safe signature verification to prevent side-channel timing attacks
 */
export function verifyWebhookSignature(
  payload: string,
  secret: string,
  timestamp: number,
  expectedSignature: string,
  toleranceSeconds: number = 300 // 5 minutes
): boolean {
  const currentTimestamp = Math.floor(Date.now() / 1000);
  if (Math.abs(currentTimestamp - timestamp) > toleranceSeconds) {
    return false;
  }

  const calculatedSignature = calculateWebhookSignature(payload, secret, timestamp);
  
  if (calculatedSignature.length !== expectedSignature.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(calculatedSignature, 'utf-8'),
    Buffer.from(expectedSignature, 'utf-8')
  );
}
