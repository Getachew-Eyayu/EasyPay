import { URL } from 'url';
import dns from 'dns/promises';
import net from 'net';

const ALLOWED_RECEIPT_DOMAINS = [
  'cbe.com.et',
  'apps.cbe.com.et',
  'mb.cbe.com.et',
  'mbreciept.cbe.com.et',
  'mbreceipt.cbe.com.et',
  'cbepay1.cbe.com.et',
  'bankofabyssinia.com',
  'cs.bankofabyssinia.com',
  'dashenbanksc.com',
  'receipts.dashenbanksc.com',
  'dashensuperapp.com',
  'receipt.dashensuperapp.com',
  'awashbank.com',
  'awashpay.awashbank.com',
  'ethiotelecom.et',
  'transactioninfo.ethiotelecom.et',
  'app.ethiotelecom.et',
  'safaricom.et',
  'receipt.safaricom.et',
  'ebirr.com',
  'receipt.ebirr.com',
  'zemenbank.com',
  'share.zemenbank.com',
  'nibbank.com.et',
  'nibinvoice.nibbank.com.et',
  'zamzambank.com.et',
  'receipt.zamzambank.com.et',
  'wegagenbanksc.com.et',
  'receipts.wegagenbanksc.com.et',
  'siinqeebank.com',
  'receipts.siinqeebank.com',
  'bunnabanksc.com',
];

const BLOCKED_IP_PATTERNS = [
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^localhost$/i,
  /^::1$/,
  /^::$/,
  /^fc00:/i,
  /^fd[0-9a-f]{2}:/i,
  /^fe80:/i,
];

export interface SafeUrlValidation {
  isValid: boolean;
  sanitizedUrl?: string;
  domain?: string;
  error?: string;
}

/**
 * Checks whether a literal hostname or IP address targets loopback, private, or link-local ranges.
 */
export function isPrivateOrReservedIp(hostOrIp: string): boolean {
  const clean = hostOrIp.replace(/^\[|\]$/g, '').toLowerCase();
  const ipv4Mapped = clean.startsWith('::ffff:') ? clean.slice(7) : clean;

  for (const pattern of BLOCKED_IP_PATTERNS) {
    if (pattern.test(clean) || pattern.test(ipv4Mapped)) {
      return true;
    }
  }
  return false;
}

/**
 * Verifies via DNS lookup that a hostname does not resolve to an internal/private IP (anti-DNS-rebinding).
 */
export async function assertPublicDnsResolution(hostname: string): Promise<void> {
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('SSRF_PROTECTION: Target IP resolves to a private or loopback address');
    }
    return;
  }

  let records: Array<{ address: string }> = [];
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    // Allow upstream fetch to fail with network error if DNS is unreachable in offline environments
    return;
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error(
        `SSRF_PROTECTION: DNS resolution for ${hostname} targeted private IP ${rec.address}`
      );
    }
  }
}

/**
 * Validates that a receipt URL belongs to a sanctioned banking domain and does not target
 * local or private network infrastructure (SSRF protection).
 */
export function validateSafeReceiptUrl(rawUrl: string): SafeUrlValidation {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      return { isValid: false, error: 'URL must begin with http:// or https://' };
    }

    const parsed = new URL(trimmed);
    const hostname = parsed.hostname.toLowerCase();

    if (isPrivateOrReservedIp(hostname)) {
      return { isValid: false, error: 'Target resolves to private or loopback address' };
    }

    const isAllowed = ALLOWED_RECEIPT_DOMAINS.some(
      (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`)
    );

    if (!isAllowed) {
      return {
        isValid: false,
        error: `Host ${hostname} is not a recognized Ethiopian bank receipt domain`,
      };
    }

    return {
      isValid: true,
      sanitizedUrl: parsed.toString(),
      domain: hostname,
    };
  } catch (err: any) {
    return {
      isValid: false,
      error: `Malformed URL: ${err.message}`,
    };
  }
}

/**
 * Validates outbound webhook URLs at dispatch time (blocks private/loopback IPs in production).
 */
export async function validateSafeWebhookTarget(rawUrl: string): Promise<void> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('SSRF_PROTECTION: Webhook URL must use HTTP or HTTPS');
  }

  if (process.env.NODE_ENV === 'production') {
    if (parsed.protocol !== 'https:') {
      throw new Error('SSRF_PROTECTION: Production webhooks require HTTPS');
    }
    if (isPrivateOrReservedIp(parsed.hostname)) {
      throw new Error('SSRF_PROTECTION: Webhook cannot target private or loopback networks');
    }
    await assertPublicDnsResolution(parsed.hostname);
  }
}

export interface SafeFetchResult {
  ok: boolean;
  status: number;
  contentType: string;
  buffer: Buffer;
  text: string;
  json: () => any;
}

/**
 * Safely fetches an HTTP endpoint with strict timeouts, DNS-rebinding checks, and response size limits.
 */
export async function safeFetch(
  url: string,
  options: {
    timeoutMs?: number;
    headers?: Record<string, string>;
    maxSizeBytes?: number;
  } = {}
): Promise<SafeFetchResult> {
  const validation = validateSafeReceiptUrl(url);
  if (!validation.isValid) {
    throw new Error(`SSRF_PROTECTION: ${validation.error}`);
  }

  await assertPublicDnsResolution(validation.domain!);

  const timeoutMs = options.timeoutMs || 10000;
  const maxSizeBytes = options.maxSizeBytes || 1024 * 1024 * 4; // 4MB limit (supports PDF receipts)

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(validation.sanitizedUrl!, {
      signal: controller.signal,
      redirect: 'error',
      headers: {
        'User-Agent': 'EasyPay-PVaaS-Verification-Engine/1.0',
        Accept: 'application/json, text/html, application/pdf, */*',
        ...options.headers,
      },
    });

    clearTimeout(timeoutId);

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > maxSizeBytes) {
      throw new Error(`Response payload exceeded limit of ${maxSizeBytes} bytes`);
    }

    const buffer = Buffer.from(arrayBuffer);
    const text = buffer.toString('utf8');

    return {
      ok: response.ok,
      status: response.status,
      contentType: response.headers.get('content-type') || '',
      buffer,
      text,
      json: () => JSON.parse(text),
    };
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error(`PROVIDER_TIMEOUT: Request timed out after ${timeoutMs}ms`);
    }
    throw err;
  }
}
