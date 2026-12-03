import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';
import { extractReceiptResponseText, parseCommonReceiptFields } from '../utils/receipt-text';

export class ZamZamPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'ZAMZAM';
  readonly displayName = 'ZamZam Bank';
  readonly category = 'BANK' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly defaultEndpoint = 'https://receipt.zamzambank.com.et';

  extractReferenceFromUrl(url: string): string | null {
    try {
      const parsed = new URL(url.trim());
      if (!parsed.hostname.toLowerCase().includes('zamzambank.com.et')) {
        return null;
      }
      const queryRef = parsed.searchParams.get('id') || parsed.searchParams.get('ref');
      const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, '');
      return queryRef || cleanPath || null;
    } catch {
      const match = url.trim().match(/receipt\.zamzambank\.com\.et\/([a-zA-Z0-9_\/-]+)/i);
      return match && match[1] ? match[1].replace(/\/+$/, '') : null;
    }
  }

  async verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult> {
    let rawToken = input.evidenceValue.trim();

    if (
      input.evidenceType === 'RECEIPT_URL' ||
      rawToken.toLowerCase().includes('zamzambank.com.et')
    ) {
      const extracted = this.extractReferenceFromUrl(rawToken);
      if (extracted) {
        rawToken = extracted;
      }
    }

    const cleanToken = rawToken.replace(/\s+/g, '');
    const upperToken = cleanToken.toUpperCase();

    if (upperToken.startsWith('MOCK-') || upperToken.startsWith('TEST-')) {
      const isAllowedMock =
        input.merchantConfig?.isSandbox ||
        process.env.NODE_ENV === 'test' ||
        process.env.NODE_ENV === 'development';

      if (!isAllowedMock) {
        return {
          success: false,
          provider: this.providerCode,
          transactionReference: upperToken,
          amount: null,
          currency: 'ETB',
          senderName: null,
          receiverName: null,
          receiverAccount: null,
          transactionDate: null,
          transactionStatus: 'FAILED',
          errorCode: 'MOCK_NOT_ALLOWED_IN_PRODUCTION',
          errorMessage:
            'Simulated MOCK/TEST references are strictly prohibited in live production environment.',
        };
      }

      const mockAccount =
        input.merchantConfig?.receivingAccounts?.[0]?.accountNumber || '001122334455';
      const mockReceiver =
        input.merchantConfig?.receivingAccounts?.[0]?.accountName || 'ZamZam Merchant Account';

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: upperToken,
        amount: input.expectedAmount || 1500,
        currency: 'ETB',
        senderName: 'ZamZam Customer',
        receiverName: mockReceiver,
        receiverAccount: mockAccount,
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
        rawResponse: { mock: true },
      };
    }

    const base = (input.merchantConfig?.customEndpoint || this.defaultEndpoint).replace(/\/+$/, '');
    const safePath = cleanToken
      .split('/')
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const endpoint = `${base}/${safePath}`;
    const timeoutMs = input.merchantConfig?.timeoutMs || 15000;

    try {
      const response = await safeFetch(endpoint, { timeoutMs });

      if (!response.ok) {
        if (response.status === 404) {
          return {
            success: false,
            provider: this.providerCode,
            transactionReference: cleanToken,
            amount: null,
            currency: null,
            senderName: null,
            receiverName: null,
            receiverAccount: null,
            transactionDate: null,
            transactionStatus: 'NOT_FOUND',
            errorCode: 'TRANSACTION_NOT_FOUND',
            errorMessage: `No ZamZam Bank receipt found for reference ${cleanToken}.`,
          };
        }

        return {
          success: false,
          provider: this.providerCode,
          transactionReference: cleanToken,
          amount: null,
          currency: null,
          senderName: null,
          receiverName: null,
          receiverAccount: null,
          transactionDate: null,
          transactionStatus: 'FAILED',
          errorCode: 'PROVIDER_UNAVAILABLE',
          errorMessage: `ZamZam Bank endpoint returned HTTP ${response.status}`,
        };
      }

      const cleanText = await extractReceiptResponseText(response);
      const parsed = parseCommonReceiptFields(cleanText);
      const isSuccessful = parsed.transactionStatus === 'COMPLETED';

      return {
        success: isSuccessful,
        provider: this.providerCode,
        transactionReference: cleanToken,
        amount: parsed.amount,
        currency: parsed.currency,
        senderName: parsed.senderName,
        receiverName: parsed.receiverName,
        receiverAccount: parsed.receiverAccount,
        transactionDate: parsed.transactionDate || new Date(),
        transactionStatus: parsed.transactionStatus,
        rawResponse: { snippet: cleanText.slice(0, 500) },
      };
    } catch (err: any) {
      const isTimeout = err.message?.includes('PROVIDER_TIMEOUT');
      return {
        success: false,
        provider: this.providerCode,
        transactionReference: cleanToken,
        amount: null,
        currency: null,
        senderName: null,
        receiverName: null,
        receiverAccount: null,
        transactionDate: null,
        transactionStatus: 'FAILED',
        errorCode: isTimeout ? 'PROVIDER_TIMEOUT' : 'PROVIDER_UNAVAILABLE',
        errorMessage: err.message,
      };
    }
  }
}
