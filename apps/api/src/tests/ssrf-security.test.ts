import {
  validateSafeReceiptUrl,
  isPrivateOrReservedIp,
  validateSafeWebhookTarget,
} from '../integrations/utils/ssrf';

describe('SSRF Protection & URL Security', () => {
  it('should accept legitimate Ethiopian bank receipt URLs', () => {
    const validUrls = [
      'https://mbreciept.cbe.com.et/fHCx9812A',
      'https://apps.cbe.com.et:100/?id=FT24089A123',
      'https://cbepay1.cbe.com.et/aureceipt?TID=DTS1234567&PH=251911223344',
      'https://cs.bankofabyssinia.com/api/onlineSlip/getDetails?id=123',
      'https://receipts.dashenbanksc.com/receipt/FT260982ABC',
      'https://receipt.dashensuperapp.com/receipt/AbC123xYz9',
      'https://awashpay.awashbank.com:8225/-ABC-123',
      'https://transactioninfo.ethiotelecom.et/receipt/RA26052ABC',
      'https://receipt.ebirr.com/nib/token123',
      'https://share.zemenbank.com/slip-123',
      'https://receipt.zamzambank.com.et/ZM-88120',
    ];

    for (const url of validUrls) {
      const res = validateSafeReceiptUrl(url);
      expect(res.isValid).toBe(true);
      expect(res.sanitizedUrl).toBeDefined();
    }
  });

  it('should block local loopback and internal private IP ranges', () => {
    const blockedUrls = [
      'http://127.0.0.1/admin',
      'http://localhost:8080/metrics',
      'http://10.0.0.1/internal',
      'http://192.168.1.100/router',
      'http://169.254.169.254/latest/meta-data', // Cloud metadata service
    ];

    for (const url of blockedUrls) {
      const res = validateSafeReceiptUrl(url);
      expect(res.isValid).toBe(false);
      expect(res.error).toBeDefined();
    }
  });

  it('should reject arbitrary non-banking domains', () => {
    const unauthorizedUrls = [
      'https://evil-attacker.com/receipt/123',
      'https://google.com/search?q=receipt',
      'https://pastebin.com/raw/fakereceipt',
    ];

    for (const url of unauthorizedUrls) {
      const res = validateSafeReceiptUrl(url);
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('not a recognized Ethiopian bank receipt domain');
    }
  });

  it('should detect IPv6 and IPv4-mapped private/loopback addresses', () => {
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('fe80::1')).toBe(true);
    expect(isPrivateOrReservedIp('fd12:3456::1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
  });

  it('should block non-HTTPS or private webhook targets in production mode', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(validateSafeWebhookTarget('http://merchant.et/webhook')).rejects.toThrow(
        'SSRF_PROTECTION'
      );
      await expect(validateSafeWebhookTarget('https://127.0.0.1/webhook')).rejects.toThrow(
        'SSRF_PROTECTION'
      );
      await expect(validateSafeWebhookTarget('https://169.254.169.254/hook')).rejects.toThrow(
        'SSRF_PROTECTION'
      );
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });
});
