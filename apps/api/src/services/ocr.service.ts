import fs from 'fs';
import path from 'path';
import { extractTextFromPdfBuffer } from '../integrations/utils/receipt-text';

export interface OcrExtractionResult {
  detectedProvider: string | null;
  extractedReference: string | null;
  extractedAmount: number | null;
  extractedCurrency: string | null;
  receiverName?: string | null;
  receiverPhone?: string | null;
  status?: string;
  rawText: string;
  confidence: number;
  candidateReferences: string[];
}

export class OcrService {
  /**
   * Performs text extraction from an uploaded receipt image.
   * NOTE: OCR output is strictly a source of transaction parameters (reference/amount),
   * NEVER proof of successful payment!
   */
  async extractReceiptData(imagePath: string): Promise<OcrExtractionResult> {
    let rawText = '';
    let confidence = 0.8;

    try {
      if (!fs.existsSync(imagePath)) {
        throw new Error(`Receipt image file not found at path: ${imagePath}`);
      }

      const fileBuffer = fs.readFileSync(imagePath);
      const isPdf =
        path.extname(imagePath).toLowerCase() === '.pdf' ||
        fileBuffer.subarray(0, 5).toString('ascii') === '%PDF-';

      if (isPdf) {
        rawText = await extractTextFromPdfBuffer(fileBuffer);
        confidence = rawText ? 0.95 : 0.0;
      } else {
        // Dynamically load Tesseract to optimize startup time
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng');
        const ret = await worker.recognize(imagePath);
        rawText = ret.data.text || '';
        confidence = ret.data.confidence ? ret.data.confidence / 100 : 0.8;
        await worker.terminate();
      }
    } catch (err: any) {
      // If Tesseract encounters an issue (e.g. missing worker in test environment),
      // we gracefully extract based on filename or text file if available
      rawText = `Failed to process image OCR: ${err.message}`;
      confidence = 0.0;
    }

    return this.parseReceiptText(rawText, confidence);
  }

  /**
   * Deterministically parses OCR text to extract provider, transaction reference candidates, and amount.
   */
  parseReceiptText(rawText: string, confidence: number = 0.8): OcrExtractionResult {
    const textUpper = rawText.toUpperCase();

    // 1. Identify Bank / Provider
    let detectedProvider: string | null = null;
    if (textUpper.includes('CBE BIRR') || textUpper.includes('CBEBIRR') || textUpper.includes('CBEPAY1')) {
      detectedProvider = 'CBEBIRR';
    } else if (textUpper.includes('COMMERCIAL BANK') || textUpper.includes('CBE')) {
      detectedProvider = 'CBE';
    } else if (
      textUpper.includes('TELEBIRR') ||
      textUpper.includes('ETHIO TELECOM') ||
      textUpper.includes('127') ||
      textUpper.includes('SEND MONEY') ||
      textUpper.includes('TRANSACTION NUMBER')
    ) {
      detectedProvider = 'TELEBIRR';
    } else if (textUpper.includes('EBIRR') || textUpper.includes('E-BIRR') || textUpper.includes('COOPAY')) {
      detectedProvider = 'EBIRR';
    } else if (textUpper.includes('ZEMEN')) {
      detectedProvider = 'ZEMEN';
    } else if (textUpper.includes('ABYSSINIA') || textUpper.includes('BOA')) {
      detectedProvider = 'BOA';
    } else if (textUpper.includes('DASHEN') || textUpper.includes('AMOLE')) {
      detectedProvider = 'DASHEN';
    } else if (textUpper.includes('AWASH')) {
      detectedProvider = 'AWASH';
    } else if (textUpper.includes('WEGAGEN')) {
      detectedProvider = 'WEGAGEN';
    } else if (textUpper.includes('SIINQEE')) {
      detectedProvider = 'SIINQEE';
    } else if (textUpper.includes('SAFARICOM') || textUpper.includes('M-PESA') || textUpper.includes('MPESA')) {
      detectedProvider = 'MPESA';
    }

    // 2. Extract Candidate References
    const candidateReferences: string[] = [];

    // FT references (CBE, Dashen, BOA) e.g., FT24089A123
    const ftMatches = rawText.match(/\b(FT[0-9A-Z]{8,14})\b/gi);
    if (ftMatches) {
      candidateReferences.push(...ftMatches.map((m) => m.toUpperCase()));
    }

    // Telebirr / generic: "Transaction Number: PKTOUIUYTG" or "Trans No: RA..."
    const txNumberMatches = rawText.match(
      /(?:Transaction\s*(?:Number|No|Num|ID)|Txn\s*ID|Trans\s*ID|Ref(?:erence)?)\s*[:#]?\s*([0-9A-Za-z_-]{6,20})/gi
    );
    if (txNumberMatches) {
      for (const m of txNumberMatches) {
        const val = m
          .replace(
            /(?:Transaction\s*(?:Number|No|Num|ID)|Txn\s*ID|Trans\s*ID|Ref(?:erence)?)\s*[:#]?\s*/i,
            ''
          )
          .trim();
        if (val) candidateReferences.push(val.toUpperCase());
      }
    }

    // Telebirr / CBE Birr known prefixes (RA..., DET..., CHQ..., PK..., DK..., DTS...)
    const telebirrMatches = rawText.match(/\b((?:RA|DET|CHQ|DAB|DEL|ADQ|PK|DK|DTS)[0-9A-Z]{6,14})\b/gi);
    if (telebirrMatches) {
      candidateReferences.push(...telebirrMatches.map((m) => m.toUpperCase()));
    }

    // General 10-character alphanumeric uppercase codes common in Ethiopian receipts
    const genericCodeMatches = rawText.match(/\b([A-Z0-9]{10})\b/g);
    if (genericCodeMatches) {
      for (const code of genericCodeMatches) {
        if (!code.includes('2026') && code !== 'SUCCESSFUL' && code !== 'VERFICATION') {
          candidateReferences.push(code.toUpperCase());
        }
      }
    }

    const uniqueCandidates = Array.from(new Set(candidateReferences));
    const extractedReference = uniqueCandidates.length > 0 ? uniqueCandidates[0] : null;

    // 3. Extract Amount (handle OCR errors like [0.00 or IO.00 -> 10.00)
    let extractedAmount: number | null = null;
    let cleanedForAmount = rawText
      .replace(/\[\s*0\.00/g, '10.00')
      .replace(/\[\s*(\d+\.\d{2})/g, '1$1')
      .replace(/[Il\|]\s*0\.00/g, '10.00');

    const amountMatch = cleanedForAmount.match(
      /(?:ETB|Amount|Birr)\s*[:]?\s*[\n\r]*\s*([\d,]+(?:\.\d{2})?)/i
    );
    if (amountMatch && amountMatch[1]) {
      const parsed = parseFloat(amountMatch[1].replace(/,/g, ''));
      if (!isNaN(parsed) && parsed > 0) {
        extractedAmount = parsed;
      }
    }

    // 4. Extract Receiver
    let receiverName: string | null = null;
    let receiverPhone: string | null = null;
    const toMatch = rawText.match(/(?:Transaction\s*To|Paid\s*To|Beneficiary|Recipient|Credited\s*Party|Credited\s*To)\s*[:]?\s*([^\n\r]+)/i);
    if (toMatch) {
      const line = toMatch[1].trim();
      const phoneMatch = line.match(/(?:\+?251|0)[\s\d\*¥¢]{8,14}/);
      if (phoneMatch) {
        receiverPhone = phoneMatch[0].replace(/[\s\*¥¢]/g, '');
      }
      const cleaned = line.replace(/(?:\+?251|0)[\s\d\*¥¢]{8,14}/g, '').replace(/[^a-zA-Z\s]/g, '').trim();
      if (cleaned.length >= 2) {
        receiverName = cleaned;
      }
    }

    // 5. Detect Status
    let status: string = 'UNKNOWN';
    if (
      /successful|Verfication is successful|Verification is successful|completed|finished/i.test(
        rawText
      )
    ) {
      status = 'COMPLETED';
    }

    return {
      detectedProvider,
      extractedReference,
      extractedAmount,
      extractedCurrency: extractedAmount ? 'ETB' : null,
      receiverName,
      receiverPhone,
      status,
      rawText,
      confidence,
      candidateReferences: uniqueCandidates,
    };
  }
}

export const ocrService = new OcrService();
