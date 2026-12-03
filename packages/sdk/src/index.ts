import crypto from 'crypto';

export interface EasyPayConfig {
  apiKey: string;
  baseUrl?: string;
  webhookSecret?: string;
  timeoutMs?: number;
}

export interface CreateCheckoutInput {
  amount: number;
  currency?: string;
  reference: string;
  description: string;
  returnUrl?: string;
  cancelUrl?: string;
  customer?: {
    name?: string;
    phone?: string;
    email?: string;
  };
  metadata?: Record<string, any>;
  expiresInHours?: number;
}

export interface CheckoutSessionResponse {
  success: boolean;
  checkoutSessionId: string;
  checkoutUrl: string;
  paymentRequestId: string;
  status: string;
  amount: number;
  currency: string;
  expiresAt: string;
}

export interface WebhookVerifyOptions {
  payload: string | Record<string, any>;
  signature: string;
  timestamp?: string | number;
  secret?: string;
}

export interface WebhookVerifyResult {
  valid: boolean;
  event?: string;
  status?: string;
  paymentRequestId?: string;
  externalId?: string;
  transactionReference?: string;
  provider?: string;
  verifiedAmount?: number;
  raw?: any;
}

export class EasyPay {
  public readonly apiKey: string;
  public readonly baseUrl: string;
  public readonly webhookSecret?: string;
  public readonly timeoutMs: number;

  constructor(config: EasyPayConfig) {
    if (!config.apiKey) {
      throw new Error('[EasyPay SDK] apiKey is required to initialize EasyPay client.');
    }
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl || 'http://localhost:4000/api/v1').replace(/\/+$/, '');
    this.webhookSecret = config.webhookSecret;
    this.timeoutMs = config.timeoutMs || 15000;
  }

  /**
   * Hosted Checkout operations
   */
  public checkout = {
    /**
     * Create a new Hosted Checkout Session in a single call.
     * Automatically creates the trusted backend Payment Request and generates the Checkout URL.
     */
    create: async (input: CreateCheckoutInput): Promise<CheckoutSessionResponse> => {
      // 1. Create Payment Request
      const prRes = await this.request('/payment-requests', {
        method: 'POST',
        body: JSON.stringify({
          externalId: input.reference,
          reference: input.reference,
          amount: input.amount,
          currency: input.currency || 'ETB',
          description: input.description,
          customerReference: input.customer
            ? `${input.customer.name || ''} - ${input.customer.phone || ''}`.trim()
            : undefined,
          metadata: {
            ...input.metadata,
            customer: input.customer,
          },
          expiresInHours: input.expiresInHours || 24,
        }),
      });

      if (!prRes.success) {
        throw new Error(prRes.error?.message || 'Failed to initialize payment request.');
      }

      const paymentRequestId = prRes.paymentRequestId || prRes.data?.id;

      // 2. Generate Hosted Checkout Session
      const sessionRes = await this.request('/checkout/sessions', {
        method: 'POST',
        body: JSON.stringify({
          paymentRequestId,
          returnUrl: input.returnUrl,
          cancelUrl: input.cancelUrl,
        }),
      });

      if (!sessionRes.success) {
        throw new Error(sessionRes.error?.message || 'Failed to create checkout session.');
      }

      return {
        success: true,
        checkoutSessionId: sessionRes.checkoutSessionId,
        checkoutUrl: sessionRes.checkoutUrl,
        paymentRequestId,
        status: sessionRes.status,
        amount: input.amount,
        currency: input.currency || 'ETB',
        expiresAt: sessionRes.expiresAt,
      };
    },

    /**
     * Retrieve status of a checkout session
     */
    getStatus: async (checkoutSessionId: string): Promise<any> => {
      const res = await this.request(`/checkout/sessions/${encodeURIComponent(checkoutSessionId)}/status`, {
        method: 'GET',
      });
      return res.data;
    },

    /**
     * Retrieve public checkout session details
     */
    get: async (checkoutSessionId: string): Promise<any> => {
      const res = await this.request(`/checkout/sessions/${encodeURIComponent(checkoutSessionId)}`, {
        method: 'GET',
      });
      return res.data;
    },
  };

  /**
   * Webhook verification helper
   */
  public webhooks = {
    /**
     * Cryptographically verifies an incoming EasyPay webhook using HMAC-SHA256
     */
    verify: (options: WebhookVerifyOptions): WebhookVerifyResult => {
      const secret = options.secret || this.webhookSecret;
      if (!secret) {
        throw new Error('[EasyPay SDK] Webhook secret must be provided to verify signatures.');
      }

      if (!options.signature) {
        return { valid: false };
      }

      const payloadString =
        typeof options.payload === 'string'
          ? options.payload
          : JSON.stringify(options.payload);

      const safeEqualHex = (a: string, b: string): boolean => {
        if (a.length !== b.length) return false;
        return crypto.timingSafeEqual(Buffer.from(a, 'utf-8'), Buffer.from(b, 'utf-8'));
      };

      let isValid = false;

      // Try timestamped HMAC first (with 5-minute anti-replay window)
      if (options.timestamp !== undefined && options.timestamp !== null && options.timestamp !== '') {
        const tsNum = typeof options.timestamp === 'number' ? options.timestamp : parseInt(options.timestamp, 10);
        const currentTs = Math.floor(Date.now() / 1000);
        if (!isNaN(tsNum) && Math.abs(currentTs - tsNum) <= 300) {
          const computed = crypto
            .createHmac('sha256', secret)
            .update(`${tsNum}.${payloadString}`)
            .digest('hex');
          isValid = safeEqualHex(computed, options.signature);
        }
      } else {
        // Direct HMAC fallback only when no timestamp header was provided
        const computedDirect = crypto
          .createHmac('sha256', secret)
          .update(payloadString)
          .digest('hex');
        isValid = safeEqualHex(computedDirect, options.signature);
      }

      const parsed = typeof options.payload === 'string' ? JSON.parse(options.payload) : options.payload;

      return {
        valid: isValid,
        event: parsed.event,
        status: parsed.status,
        paymentRequestId: parsed.paymentRequestId,
        externalId: parsed.externalId,
        transactionReference: parsed.transactionReference,
        provider: parsed.provider,
        verifiedAmount: parsed.verifiedAmount,
        raw: parsed,
      };
    },
  };

  /**
   * Internal authenticated HTTP client
   */
  private async request(path: string, options: RequestInit = {}): Promise<any> {
    const url = `${this.baseUrl}${path.startsWith('/') ? path : '/' + path}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        ...(options.headers as Record<string, string>),
      };

      const res = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        const errMsg = json?.error?.message || json?.message || `HTTP ${res.status}: ${res.statusText}`;
        const error: any = new Error(errMsg);
        error.status = res.status;
        error.data = json;
        throw error;
      }

      return json;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export default EasyPay;
