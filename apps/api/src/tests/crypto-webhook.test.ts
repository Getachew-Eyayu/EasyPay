import {
  generateApiKey,
  generateWebhookSecret,
  calculateWebhookSignature,
  verifyWebhookSignature,
} from '../utils/crypto';
import { EasyPay } from '../../../../packages/sdk/src/index';

describe('Cryptographic and Webhook Signature Security', () => {
  it('should generate properly formatted sandbox and production API keys', () => {
    const sandboxKey = generateApiKey('SANDBOX');
    expect(sandboxKey.apiKey.startsWith('ep_test_')).toBe(true);
    expect(sandboxKey.keyPrefix.startsWith('ep_test_')).toBe(true);
    expect(sandboxKey.keyHash).toHaveLength(64); // SHA-256 hex length

    const prodKey = generateApiKey('PRODUCTION');
    expect(prodKey.apiKey.startsWith('ep_live_')).toBe(true);
    expect(prodKey.keyPrefix.startsWith('ep_live_')).toBe(true);
  });

  it('should generate high-entropy Webhook endpoint secrets', () => {
    const webhookSecret = generateWebhookSecret();
    expect(webhookSecret.secret.startsWith('whsec_')).toBe(true);
    expect(webhookSecret.secretHash).toHaveLength(64);
  });

  it('should correctly calculate and verify HMAC-SHA256 webhook signatures', () => {
    const secret = 'whsec_test_secret_key_12345';
    const payload = JSON.stringify({
      event: 'payment.matched',
      event_id: 'evt_987654',
      data: { amount: 2000, reference: 'AAU-2026' },
    });
    const currentTimestamp = Math.floor(Date.now() / 1000);

    const signature = calculateWebhookSignature(payload, secret, currentTimestamp);
    expect(signature).toBeDefined();
    expect(signature).toHaveLength(64);

    const isValid = verifyWebhookSignature(payload, secret, currentTimestamp, signature);
    expect(isValid).toBe(true);
  });

  it('should reject tampered payload with invalid signature', () => {
    const secret = 'whsec_test_secret_key_12345';
    const originalPayload = JSON.stringify({ amount: 2000 });
    const tamperedPayload = JSON.stringify({ amount: 9999 });
    const timestamp = Math.floor(Date.now() / 1000);

    const signature = calculateWebhookSignature(originalPayload, secret, timestamp);
    const isValid = verifyWebhookSignature(tamperedPayload, secret, timestamp, signature);

    expect(isValid).toBe(false);
  });

  it('should reject webhook replay attacks with expired timestamps', () => {
    const secret = 'whsec_test_secret_key_12345';
    const payload = JSON.stringify({ amount: 2000 });
    const oldTimestamp = Math.floor(Date.now() / 1000) - 600; // 10 minutes ago (tolerance is 5 min)

    const signature = calculateWebhookSignature(payload, secret, oldTimestamp);
    const isValid = verifyWebhookSignature(payload, secret, oldTimestamp, signature);

    expect(isValid).toBe(false);
  });

  it('should verify and reject replay attacks cleanly inside EasyPay SDK', () => {
    const secret = 'whsec_sdk_test_secret_12345';
    const sdk = new EasyPay({ apiKey: 'ep_test_demo', webhookSecret: secret });
    const payload = JSON.stringify({ event: 'payment.verified', status: 'VERIFIED' });
    const nowTs = Math.floor(Date.now() / 1000);
    const validSig = calculateWebhookSignature(payload, secret, nowTs);

    const okRes = sdk.webhooks.verify({ payload, signature: validSig, timestamp: nowTs });
    expect(okRes.valid).toBe(true);

    const expiredTs = nowTs - 600;
    const expiredSig = calculateWebhookSignature(payload, secret, expiredTs);
    const expiredRes = sdk.webhooks.verify({ payload, signature: expiredSig, timestamp: expiredTs });
    expect(expiredRes.valid).toBe(false);
  });
});
