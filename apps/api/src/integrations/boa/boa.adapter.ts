import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';

export class BoaPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'BOA';
  readonly displayName = 'Bank of Abyssinia';
  readonly category = 'BANK' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly defaultEndpoint = 'https://cs.bankofabyssinia.com/api/onlineSlip/getDetails';

  extractReferenceFromUrl(url: string): string | null {
    try {
      const trimmed = url.trim();
      const match = trimmed.match(/onlineSlip.*?[?&]id=([a-zA-Z0-9]+)/i);
      if (match && match[1]) {
        return match[1];
      }
      return null;
    } catch {
      return null;
    }
  }

  async verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult> {
    let rawReference = input.evidenceValue.trim();

    if (input.evidenceType === 'RECEIPT_URL') {
      const extracted = this.extractReferenceFromUrl(rawReference);
      if (extracted) {
        rawReference = extracted;
      }
    }

    const normalizedRef = rawReference.toUpperCase().replace(/\s+/g, '');

    // Bank of Abyssinia query requires reference + last 5 digits of the account
    const receivingAccount =
      input.expectedReceiverAccount ||
      input.merchantConfig?.receivingAccounts?.[0]?.accountNumber;

    // Handle development / test mock references for sandbox & automated testing
    if (normalizedRef.startsWith('MOCK-') || normalizedRef.startsWith('TEST-')) {
      const isAllowedMock =
        input.merchantConfig?.isSandbox ||
        process.env.NODE_ENV === 'test' ||
        process.env.NODE_ENV === 'development';

      if (!isAllowedMock) {
        return {
          success: false,
          provider: this.providerCode,
          transactionReference: normalizedRef,
          amount: null,
          currency: 'ETB',
          senderName: null,
          receiverName: null,
          receiverAccount: null,
          transactionDate: null,
          transactionStatus: 'FAILED',
          errorCode: 'MOCK_NOT_ALLOWED_IN_PRODUCTION',
          errorMessage: 'Simulated MOCK/TEST references are strictly prohibited in live production environment.',
        };
      }

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount: input.expectedAmount || 1500,
        currency: 'ETB',
        senderName: 'Test Payer',
        receiverName: 'Test Merchant BOA Account',
        receiverAccount: receivingAccount || '1029384756',
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
        rawResponse: { mock: true, note: 'Mock BOA transaction verification' },
      };
    }

    let accountSuffix = '';
    if (receivingAccount && receivingAccount.length >= 5) {
      accountSuffix = receivingAccount.slice(-5);
    }

    // Check if the input already contains the suffix or if we need to append it
    const queryId = normalizedRef.endsWith(accountSuffix)
      ? normalizedRef
      : `${normalizedRef}${accountSuffix}`;

    const endpoint =
      input.merchantConfig?.customEndpoint ||
      `${this.defaultEndpoint}/?id=${encodeURIComponent(queryId)}`;
    const timeoutMs = input.merchantConfig?.timeoutMs || 10000;

    try {
      const response = await safeFetch(endpoint, {
        timeoutMs,
        headers: { Accept: 'application/json, text/plain, */*' },
      });

      if (!response.ok) {
        if (response.status === 404) {
          return {
            success: false,
            provider: this.providerCode,
            transactionReference: normalizedRef,
            amount: null,
            currency: null,
            senderName: null,
            receiverName: null,
            receiverAccount: null,
            transactionDate: null,
            transactionStatus: 'NOT_FOUND',
            errorCode: 'TRANSACTION_NOT_FOUND',
            errorMessage: `No Bank of Abyssinia transaction found for reference ${normalizedRef}.`,
          };
        }

        return {
          success: false,
          provider: this.providerCode,
          transactionReference: normalizedRef,
          amount: null,
          currency: null,
          senderName: null,
          receiverName: null,
          receiverAccount: null,
          transactionDate: null,
          transactionStatus: 'FAILED',
          errorCode: 'PROVIDER_UNAVAILABLE',
          errorMessage: `Bank of Abyssinia returned status ${response.status}`,
        };
      }

      const data = response.json();
      const tx = data.details || data.data || data;
      const amount = parseFloat(tx.amount || tx.transactionAmount || '0');
      const currency = (tx.currency || 'ETB').toUpperCase();
      const receiver = tx.beneficiaryName || tx.receiverName || null;
      const receiverAcc = tx.beneficiaryAccount || tx.receiverAccount || receivingAccount || null;
      const sender = tx.remitterName || tx.senderName || null;
      const txDateStr = tx.transactionDate || tx.date;
      const txDate = txDateStr ? new Date(txDateStr) : new Date();

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: tx.transactionId || normalizedRef,
        amount: isNaN(amount) ? null : amount,
        currency,
        senderName: sender,
        receiverName: receiver,
        receiverAccount: receiverAcc,
        transactionDate: isNaN(txDate.getTime()) ? null : txDate,
        transactionStatus: 'COMPLETED',
        rawResponse: data,
      };
    } catch (err: any) {
      const isTimeout = err.message.includes('PROVIDER_TIMEOUT');
      return {
        success: false,
        provider: this.providerCode,
        transactionReference: normalizedRef,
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
