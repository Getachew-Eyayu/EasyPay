import {
  EvidenceType,
  ProviderVerificationInput,
  ProviderVerificationResult,
} from '@easypay/shared';
import { PaymentProviderAdapter } from '../interfaces/provider-adapter.interface';
import { safeFetch } from '../utils/ssrf';

export class CbePaymentAdapter implements PaymentProviderAdapter {
  readonly providerCode = 'CBE';
  readonly displayName = 'Commercial Bank of Ethiopia';
  readonly category = 'BANK' as const;
  readonly supportedMethods: EvidenceType[] = [
    'TRANSACTION_REFERENCE',
    'RECEIPT_URL',
    'RECEIPT_UPLOAD',
  ];
  readonly isConfigured = true;
  readonly defaultEndpoint = 'https://Mb.cbe.com.et/api/v1/transactions/public/transaction-detail';

  extractReferenceFromUrl(url: string): string | null {
    try {
      const trimmed = url.trim();

      // Handle modern mobile receipt share link: https://mbreciept.cbe.com.et/{token} or mbreceipt
      const mbMatch = trimmed.match(/mbrecie?pt\.cbe\.com\.et\/([a-zA-Z0-9_-]+)/i);
      if (mbMatch && mbMatch[1]) {
        return mbMatch[1];
      }

      // Handle legacy portal slip format: https://apps.cbe.com.et:100/?id={reference}
      const legacyMatch = trimmed.match(/apps\.cbe\.com\.et(?::\d+)?\/\?id=([a-zA-Z0-9_-]+)/i);
      if (legacyMatch && legacyMatch[1]) {
        return legacyMatch[1];
      }

      // Handle direct v2 token format
      const v2Match = trimmed.match(/\b(v2-[a-zA-Z0-9_-]+)\b/);
      if (v2Match && v2Match[1]) {
        return v2Match[1];
      }

      // Handle transaction detail API path format
      const apiMatch = trimmed.match(/transaction-detail\/([a-zA-Z0-9_-]+)/i);
      if (apiMatch && apiMatch[1]) {
        return apiMatch[1];
      }

      // Handle standard FT reference format (e.g. FT263344JKQC)
      const ftMatch = trimmed.match(/\b(FT[0-9A-Z]{8,14})\b/i);
      if (ftMatch && ftMatch[1]) {
        return ftMatch[1].toUpperCase();
      }

      return null;
    } catch {
      return null;
    }
  }

  async verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult> {
    let rawInput = input.evidenceValue.trim();

    // If input contains a URL or mbreciept/mbreceipt domain, extract token regardless of evidenceType
    if (
      input.evidenceType === 'RECEIPT_URL' ||
      rawInput.startsWith('http://') ||
      rawInput.startsWith('https://') ||
      rawInput.includes('mbreciept') ||
      rawInput.includes('mbreceipt') ||
      rawInput.includes('cbe.com.et')
    ) {
      const extracted = this.extractReferenceFromUrl(rawInput);
      if (extracted) {
        rawInput = extracted;
      }
    }

    // Determine normalized reference:
    // IMPORTANT: tokens starting with "v2-" or containing mixed case are CASE-SENSITIVE base64 hashes!
    // FT codes (e.g. FT263344JKQC) are UPPERCASE.
    let normalizedRef = rawInput.replace(/\s+/g, '');
    if (!normalizedRef.startsWith('v2-')) {
      const ftMatch = normalizedRef.match(/\b(FT[0-9A-Z]{8,14})\b/i);
      if (ftMatch) {
        normalizedRef = ftMatch[1].toUpperCase();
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

      const mockAmount = input.expectedAmount || 2000;
      const mockAccount =
        input.merchantConfig?.receivingAccounts?.[0]?.accountNumber || '1000123456789';
      const mockReceiver =
        input.merchantConfig?.receivingAccounts?.[0]?.accountName || 'Merchant Account';

      return {
        success: true,
        provider: this.providerCode,
        transactionReference: normalizedRef,
        amount: mockAmount,
        currency: 'ETB',
        senderName: 'Customer Real Payer',
        receiverName: mockReceiver,
        receiverAccount: mockAccount,
        transactionDate: new Date(),
        transactionStatus: 'COMPLETED',
        isMock: true,
        rawResponse: {
          mock: true,
          note: 'CBE verification against registered merchant account',
        },
      };
    }

    const endpoint =
      input.merchantConfig?.customEndpoint || `${this.defaultEndpoint}/${encodeURIComponent(normalizedRef)}`;
    const timeoutMs = input.merchantConfig?.timeoutMs || 20000;

    try {
      // CBE Mobile Banking public verification API requires client identification headers
      const response = await safeFetch(endpoint, {
        timeoutMs,
        headers: {
          Accept: 'application/json, text/plain, */*',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Origin: 'https://mbreciept.cbe.com.et',
          Referer: `https://mbreciept.cbe.com.et/${normalizedRef}`,
          'X-App-ID': 'd1292e42-7400-49de-a2d3-9731caa4c819',
          'X-App-Version': '0a01980b-9859-1369-8198-59f403820000',
        },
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
            errorMessage: `No transaction found for CBE reference ${normalizedRef}.`,
          };
        }

        const errorDetail = response.text || '';
        let errorMsg = `CBE endpoint returned HTTP status ${response.status}`;
        if (normalizedRef.startsWith('FT') || errorDetail.includes('legacy token')) {
          errorMsg =
            'Commercial Bank of Ethiopia (CBE) requires the digital receipt link (from "Share Receipt" in CBE Mobile Banking, e.g. https://mbreciept.cbe.com.et/v2-...) or receipt screenshot. Raw FT reference codes alone are restricted by CBE for privacy.';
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
          errorCode: 'INVALID_REFERENCE_FORMAT',
          errorMessage: errorMsg,
        };
      }

      const data = response.json();

      // Normalize CBE response fields from live ledger
      const txData = data.data || data;

      // Amount: CBE returns amountCredited / amountDebited / debitAmount
      const rawAmt =
        txData.amountCredited ||
        txData.debitAmount ||
        txData.amountDebited ||
        txData.amount ||
        txData.transAmount ||
        '0';
      const amountVal = parseFloat(String(rawAmt).replace(/[^0-9.]/g, ''));

      const currency = (
        txData.creditCurrency ||
        txData.debitCurrency ||
        txData.currency ||
        'ETB'
      ).toUpperCase();

      // Accounts: CBE uses creditAccountNo for credited receiver and debitAccountNo for payer
      const receiverAcc =
        txData.creditAccountNo ||
        txData.creditedAccount ||
        txData.toAccount ||
        txData.receiverAccount ||
        null;

      const receiverName =
        txData.creditAccountHolder ||
        txData.receiverName ||
        txData.creditedCustomerName ||
        null;

      const senderName =
        txData.debitAccountHolder ||
        txData.debitedCustomerName ||
        txData.senderName ||
        null;

      const txDateStr =
        txData.dateTimes?.[0] ||
        txData.transDate ||
        txData.transactionDate ||
        txData.createdDate ||
        txData.processingDate;
      const txDate = txDateStr ? new Date(txDateStr) : new Date();

      const statusRaw = (txData.status || txData.transactionStatus || 'COMPLETED').toUpperCase();
      const isSuccess =
        statusRaw === 'SUCCESS' ||
        statusRaw === 'COMPLETED' ||
        statusRaw === 'SUCCESSFUL';

      // CBE FT reference code (e.g. FT263344JKQC)
      const officialRef = txData.id || txData.transactionId || txData.reference || normalizedRef;

      return {
        success: isSuccess,
        provider: this.providerCode,
        transactionReference: officialRef,
        amount: isNaN(amountVal) ? null : amountVal,
        currency,
        senderName,
        receiverName,
        receiverAccount: receiverAcc,
        transactionDate: isNaN(txDate.getTime()) ? null : txDate,
        transactionStatus: isSuccess ? 'COMPLETED' : statusRaw,
        rawResponse: data,
      };
    } catch (err: any) {
      const isTimeout =
        err.message?.includes('PROVIDER_TIMEOUT') ||
        err.message?.includes('timeout') ||
        err.message?.includes('AbortError');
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
        errorMessage: isTimeout
          ? 'CBE receipt verification endpoint timed out.'
          : `Failed to query CBE endpoint: ${err.message}`,
      };
    }
  }
}
