import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';

export class TelebirrPaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'TELEBIRR';
  readonly displayName = 'Telebirr (Ethio Telecom)';
  readonly category = 'MOBILE_MONEY' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly isGeoRestricted = true;
  readonly defaultEndpoint = 'https://transactioninfo.ethiotelecom.et/receipt';

  extractReferenceFromUrl(url: string): string | null {
    try {
      const match = url.trim().match(/transactioninfo\.ethiotelecom\.et\/receipt\/([a-zA-Z0-9_-]+)/i);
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

    let normalizedRef = rawReference.toUpperCase().replace(/\s+/g, '');

    // Check if input is a Telebirr SMS paste
    let extractedAmountFromText: number | null = null;
    let extractedReceiverPhone: string | null = null;
    let extractedReceiverName: string | null = null;

    if (rawReference.length > 25 || rawReference.includes('transferred') || rawReference.includes('payment') || rawReference.includes('ETB')) {
      // Extract Trans No / Ref
      const refMatch = rawReference.match(/(?:Trans(?:action)?(?:\s*No|\s*Number|\s*ID)?|Ref)\s*[:#]?\s*([0-9A-Za-z_-]{6,18})/i);
      if (refMatch) {
        normalizedRef = refMatch[1].toUpperCase();
      } else {
        const rawCodeMatch = rawReference.match(/\b((?:RA|DET|CHQ|DAB|DEL|ADQ|\d{8,14})[0-9A-Z]{0,6})\b/i);
        if (rawCodeMatch) normalizedRef = rawCodeMatch[1].toUpperCase();
      }

      // Extract amount
      const amtMatch = rawReference.match(/(?:ETB|Amount)\s*[:]?\s*([\d,]+(?:\.\d{1,2})?)/i);
      if (amtMatch) {
        extractedAmountFromText = parseFloat(amtMatch[1].replace(/,/g, ''));
      }

      // Extract receiver phone (e.g. 0980542838 or +251980542838)
      const phoneMatch = rawReference.match(/(?:\+?251|0)(9\d{8}|7\d{8})/);
      if (phoneMatch) {
        extractedReceiverPhone = phoneMatch[0];
      }

      // Extract receiver name (e.g. to GETACHEW)
      const nameMatch = rawReference.match(/(?:to|paid to)\s+([A-Za-z\s]+?)(?:\s*\(|\s+on|\.|\d|$)/i);
      if (nameMatch) {
        extractedReceiverName = nameMatch[1].trim();
      }
    }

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

      const mockAccount =
        input.merchantConfig?.receivingAccounts?.[0]?.accountNumber || '127000123';
      const mockReceiver =
        input.merchantConfig?.receivingAccounts?.[0]?.accountName || 'Telebirr Merchant Account';

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount: input.expectedAmount || 500,
        currency: 'ETB',
        senderName: 'Customer Mobile Payer',
        receiverName: mockReceiver,
        receiverAccount: mockAccount,
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
        rawResponse: { mock: true },
      };
    }

    const endpoint =
      input.merchantConfig?.customEndpoint ||
      `${this.defaultEndpoint}/${encodeURIComponent(normalizedRef)}`;
    const timeoutMs = input.merchantConfig?.timeoutMs || 20000;

    try {
      const response = await safeFetch(endpoint, { timeoutMs });

      if (!response.ok) {
        if (response.status === 403 || response.status === 451) {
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
            transactionStatus: 'REVIEW_REQUIRED',
            errorCode: 'GEO_RESTRICTED',
            errorMessage:
              'Telebirr verification endpoint is geo-restricted to Ethiopian telecom IP subnets.',
          };
        }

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
          errorCode: 'PROVIDER_UNAVAILABLE',
          errorMessage: `Telebirr endpoint returned HTTP ${response.status}`,
        };
      }

      const rawHtml = response.text;
      const cleanText = rawHtml.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

      // Check if Ethio Telecom returned error page
      if (cleanText.includes('This request is not correct') || cleanText.includes('No record found')) {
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
          transactionStatus: 'NOT_FOUND',
          errorCode: 'TRANSACTION_NOT_FOUND',
          errorMessage: `No transaction found on Telebirr ledger for reference ${normalizedRef}.`,
          rawResponse: { message: 'This request is not correct' },
        };
      }

      // 1. Transaction Reference / Invoice No
      let reference = normalizedRef;
      const refMatch = cleanText.match(/(?:Invoice No\.?|የክፍያ ቁጥር\/Invoice No\.?)\s*([A-Za-z0-9_-]+)/i);
      if (refMatch) {
        reference = refMatch[1].trim();
      }

      // 2. Amount: "10 Birr" or "Settled Amount ... 10 Birr"
      let amount: number | null = null;
      const settledMatch = cleanText.match(
        /(?:Settled Amount|የተከፈለው መጠን\/Settled Amount)[\s\S]*?([\d,]+(?:\.\d{1,2})?)\s*(?:Birr|ETB)/i
      );
      if (settledMatch && settledMatch[1]) {
        amount = parseFloat(settledMatch[1].replace(/,/g, ''));
      } else {
        const birrMatch = cleanText.match(/([\d,]+(?:\.\d{1,2})?)\s*Birr/i);
        if (birrMatch) {
          amount = parseFloat(birrMatch[1].replace(/,/g, ''));
        }
      }

      // 3. Payer Name
      let senderName: string | null = null;
      const payerMatch = cleanText.match(
        /(?:Payer Name|የከፋይ ስም\/Payer Name)\s*([^0-9\n\r]+?)(?:\s*የከፋይ|\s*Payer|\s*TIN|$)/i
      );
      if (payerMatch) {
        senderName = payerMatch[1].trim();
      }

      // 4. Credited Party Name
      let receiverName: string | null = null;
      const receiverMatch = cleanText.match(
        /(?:Credited Party name|የገንዘብ ተቀባይ ስም\/Credited Party name)\s*([^0-9\n\r]+?)(?:\s*የገንዘብ|\s*Credited|\s*የክፍያው|$)/i
      );
      if (receiverMatch) {
        receiverName = receiverMatch[1].trim();
      }

      // 5. Credited Party Account No
      let receiverAccount: string | null = null;
      const recAccMatch = cleanText.match(
        /(?:Credited party account no|የገንዘብ ተቀባይ ቴሌብር ቁ.\/Credited party account no)\s*([\d\*]+)/i
      );
      if (recAccMatch) {
        receiverAccount = recAccMatch[1].trim();
      }

      // 6. Status
      let transactionStatus = 'FAILED';
      const statusMatch = cleanText.match(
        /(?:transaction status|የክፍያው ሁኔታ\/transaction status)\s*([A-Za-z]+)/i
      );
      if (statusMatch) {
        const rawSt = statusMatch[1].trim().toUpperCase();
        if (rawSt === 'COMPLETED' || rawSt === 'SUCCESS' || rawSt === 'SUCCESSFUL') {
          transactionStatus = 'COMPLETED';
        } else {
          transactionStatus = rawSt;
        }
      }

      // 7. Date
      let transactionDate = new Date();
      const dateMatch = cleanText.match(/(\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2}:\d{2})/);
      if (dateMatch) {
        const parts = dateMatch[1].split(/[- :]/);
        transactionDate = new Date(
          `${parts[2]}-${parts[1]}-${parts[0]}T${parts[3]}:${parts[4]}:${parts[5]}`
        );
      }

      const isSuccess = transactionStatus === 'COMPLETED' && amount !== null && amount > 0;

      return {
        success: isSuccess,
        provider: this.providerCode,
        transactionReference: reference,
        amount,
        currency: 'ETB',
        senderName,
        receiverName,
        receiverAccount,
        transactionDate,
        transactionStatus,
        rawResponse: {
          reference,
          amount,
          senderName,
          receiverName,
          receiverAccount,
          transactionStatus,
          isLiveQuery: true,
          liveEndpoint: endpoint,
        },
      };
    } catch (err: any) {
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
        errorCode: 'PROVIDER_TIMEOUT',
        errorMessage: `Telebirr live endpoint error: ${err.message}`,
      };
    }
  }
}
