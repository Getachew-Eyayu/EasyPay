import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';
import { extractReceiptResponseText } from '../utils/receipt-text';

export class DashenPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'DASHEN';
  readonly displayName = 'Dashen Bank (SuperApp / Amole)';
  readonly category = 'BANK' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly defaultEndpoint = 'https://receipt.dashensuperapp.com/receipt';
  private readonly legacyEndpoint = 'https://receipts.dashenbanksc.com/receipt';

  extractReferenceFromUrl(url: string): string | null {
    try {
      const superAppMatch = url.trim().match(/receipt\.dashensuperapp\.com\/receipt\/([a-zA-Z0-9_-]+)/i);
      if (superAppMatch && superAppMatch[1]) {
        return superAppMatch[1];
      }

      const legacyMatch = url.trim().match(/receipts\.dashenbanksc\.com\/receipt\/([a-zA-Z0-9_-]+)/i);
      if (legacyMatch && legacyMatch[1]) {
        return legacyMatch[1];
      }
      return null;
    } catch {
      return null;
    }
  }

  async verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult> {
    const originalInput = input.evidenceValue.trim();
    const isLegacyUrl = originalInput.toLowerCase().includes('receipts.dashenbanksc.com');
    const isSuperAppUrl = originalInput.toLowerCase().includes('receipt.dashensuperapp.com');

    let rawReference = originalInput;

    if (input.evidenceType === 'RECEIPT_URL' || isLegacyUrl || isSuperAppUrl) {
      const extracted = this.extractReferenceFromUrl(rawReference);
      if (extracted) {
        rawReference = extracted;
      }
    }

    const cleanToken = rawReference.replace(/\s+/g, '');
    const upperToken = cleanToken.toUpperCase();

    // Handle development / test mock references for sandbox & automated testing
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
          errorMessage: 'Simulated MOCK/TEST references are strictly prohibited in live production environment.',
        };
      }

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: upperToken,
        amount: input.expectedAmount || 3500,
        currency: 'ETB',
        senderName: 'Test Student',
        receiverName: 'Dashen Merchant Account',
        receiverAccount: '5123984712',
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
        rawResponse: { mock: true },
      };
    }

    // Use legacy portal when legacy URL or classic FT reference is supplied; SuperApp otherwise
    const useLegacy = isLegacyUrl || (!isSuperAppUrl && /^FT[0-9A-Z]{6,16}$/i.test(cleanToken));
    const baseUrl = input.merchantConfig?.customEndpoint || (useLegacy ? this.legacyEndpoint : this.defaultEndpoint);
    const normalizedRef = useLegacy ? upperToken : cleanToken;
    const endpoint = `${baseUrl}/${encodeURIComponent(normalizedRef)}`;
    const timeoutMs = input.merchantConfig?.timeoutMs || 10000;

    try {
      const response = await safeFetch(endpoint, { timeoutMs });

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
            errorMessage: `Dashen receipt ${normalizedRef} was not found.`,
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
          errorMessage: `Dashen receipt endpoint responded with status ${response.status}`,
        };
      }

      const bodyText = await extractReceiptResponseText(response);

      // Dashen returns an HTML receipt. Parse fields via regex.
      let amount: number | null = null;
      let currency = 'ETB';
      let receiverName: string | null = null;
      let receiverAccount: string | null = null;
      let senderName: string | null = null;
      let txDate: Date | null = null;

      // Amount regex e.g., "ETB 2,500.00" or "Amount: 2500.00"
      const amountMatch = bodyText.match(/(?:ETB|Amount)\s*[:]?\s*([\d,]+(?:\.\d{2})?)/i);
      if (amountMatch && amountMatch[1]) {
        amount = parseFloat(amountMatch[1].replace(/,/g, ''));
      }

      // Receiver Name regex
      const receiverMatch = bodyText.match(/(?:Credited To|Receiver|Beneficiary)\s*[:]?\s*([^<\n\r]+)/i);
      if (receiverMatch && receiverMatch[1]) {
        receiverName = receiverMatch[1].trim();
      }

      // Receiver Account regex
      const accMatch = bodyText.match(/(?:Account Number|Credited Account)\s*[:]?\s*([\d*]+)/i);
      if (accMatch && accMatch[1]) {
        receiverAccount = accMatch[1].trim();
      }

      // Sender regex
      const senderMatch = bodyText.match(/(?:Debited From|Sender|Remitter)\s*[:]?\s*([^<\n\r]+)/i);
      if (senderMatch && senderMatch[1]) {
        senderName = senderMatch[1].trim();
      }

      // Date regex
      const dateMatch = bodyText.match(/(?:Date|Payment Date)\s*[:]?\s*([^<\n\r]+)/i);
      if (dateMatch && dateMatch[1]) {
        const parsedDate = new Date(dateMatch[1].trim());
        if (!isNaN(parsedDate.getTime())) {
          txDate = parsedDate;
        }
      }

      const isSuccessful = amount !== null && amount > 0;

      return {
        success: isSuccessful,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount,
        currency,
        senderName,
        receiverName,
        receiverAccount,
        transactionDate: txDate || new Date(),
        transactionStatus: isSuccessful ? 'COMPLETED' : 'INCONCLUSIVE',
        rawResponse: { snippet: bodyText.slice(0, 500) },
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
