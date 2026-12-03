import { ProviderCode } from '../types/index';

export interface ParsedReceiptMessage {
  rawInput: string;
  isMessage: boolean;
  extractedUrl: string | null;
  isKnownBankUrl: boolean;
  detectedProvider: ProviderCode | null;
  extractedReference: string | null;
  recommendedEvidenceType: 'RECEIPT_URL' | 'TRANSACTION_REFERENCE';
  recommendedValue: string;
}

const RECEIPT_DOMAIN_PROVIDER_MAP: Array<{ suffix: string; provider: ProviderCode }> = [
  { suffix: 'cbepay1.cbe.com.et', provider: 'CBEBIRR' },
  { suffix: 'mbreciept.cbe.com.et', provider: 'CBE' },
  { suffix: 'mbreceipt.cbe.com.et', provider: 'CBE' },
  { suffix: 'apps.cbe.com.et', provider: 'CBE' },
  { suffix: 'mb.cbe.com.et', provider: 'CBE' },
  { suffix: 'cbe.com.et', provider: 'CBE' },
  { suffix: 'bankofabyssinia.com', provider: 'BOA' },
  { suffix: 'dashensuperapp.com', provider: 'DASHEN' },
  { suffix: 'dashenbanksc.com', provider: 'DASHEN' },
  { suffix: 'awashbank.com', provider: 'AWASH' },
  { suffix: 'ethiotelecom.et', provider: 'TELEBIRR' },
  { suffix: 'safaricom.et', provider: 'MPESA' },
  { suffix: 'ebirr.com', provider: 'EBIRR' },
  { suffix: 'zemenbank.com', provider: 'ZEMEN' },
  { suffix: 'zamzambank.com.et', provider: 'ZAMZAM' },
  { suffix: 'wegagenbanksc.com.et', provider: 'WEGAGEN' },
  { suffix: 'siinqeebank.com', provider: 'SIINQEE' },
  { suffix: 'bunnabanksc.com', provider: 'BUNNA' },
];

/**
 * Identifies the Ethiopian provider associated with a receipt URL hostname.
 */
export function identifyProviderFromUrl(rawUrl: string): ProviderCode | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const hostname = parsed.hostname.toLowerCase();

    for (const entry of RECEIPT_DOMAIN_PROVIDER_MAP) {
      if (hostname === entry.suffix || hostname.endsWith(`.${entry.suffix}`)) {
        return entry.provider;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Extracts all HTTP/HTTPS URLs from an arbitrary SMS or confirmation message,
 * stripping trailing sentence punctuation such as periods, commas, or brackets.
 */
export function extractUrlsFromText(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"'`]+/gi);
  if (!matches) return [];

  return matches
    .map((u) => u.replace(/[.,;!?)\]]+$/g, '').trim())
    .filter((u) => u.length > 8);
}

/**
 * Extracts a candidate transaction reference from a pasted SMS message when no receipt URL is present.
 */
export function extractReferenceFromText(text: string): string | null {
  if (!text) return null;

  // 1. CBE / BOA / Dashen FT codes
  const ftMatch = text.match(/\b(FT[0-9A-Z]{8,16})\b/i);
  if (ftMatch && ftMatch[1]) {
    return ftMatch[1].toUpperCase();
  }

  // 2. Telebirr / CBE Birr known transaction prefixes
  const prefixMatch = text.match(/\b((?:RA|DET|CHQ|DAB|DEL|ADQ|PK|DK|DTS)[0-9A-Z]{6,14})\b/i);
  if (prefixMatch && prefixMatch[1]) {
    return prefixMatch[1].toUpperCase();
  }

  // 3. Explicit labeled reference ("Transaction No: ...", "Ref: ...", etc.)
  const labeledMatch = text.match(
    /(?:Transaction\s*(?:Number|No|Num|ID)|Txn\s*ID|Trans\s*(?:No|ID)|TID|Ref(?:erence)?(?:\s*(?:No|Number|ID))?)\s*(?:is|:|#)?\s*([A-Za-z0-9_-]{6,24})/i
  );
  if (labeledMatch && labeledMatch[1]) {
    const val = labeledMatch[1].trim();
    if (!['NUMBER', 'RECEIPT', 'COMPLETED', 'SUCCESSFUL'].includes(val.toUpperCase())) {
      return val.toUpperCase();
    }
  }

  // 4. Generic 10-char uppercase alphanumeric receipt code (e.g., M-Pesa / Telebirr)
  const genericMatches = text.match(/\b([A-Z0-9]{10})\b/g);
  if (genericMatches) {
    for (const code of genericMatches) {
      if (!/^\d+$/.test(code) && !['SUCCESSFUL', 'VERFICATION'].includes(code)) {
        return code;
      }
    }
  }

  return null;
}

/**
 * Parses a pasted receipt link OR full SMS/chat confirmation message,
 * prioritizing any recognized Ethiopian bank receipt link inside the message.
 */
export function parsePastedReceiptMessage(rawInput: string): ParsedReceiptMessage {
  const trimmed = (rawInput || '').trim();
  const isMessage = /\s/.test(trimmed);
  const urls = extractUrlsFromText(trimmed);

  let selectedUrl: string | null = null;
  let detectedProvider: ProviderCode | null = null;
  let isKnownBankUrl = false;

  // Prefer URLs belonging to recognized Ethiopian banking/wallet domains
  for (const url of urls) {
    const provider = identifyProviderFromUrl(url);
    if (provider) {
      selectedUrl = url;
      detectedProvider = provider;
      isKnownBankUrl = true;
      break;
    }
  }

  // Fallback to first extracted HTTP(S) URL if none matched known bank domains
  if (!selectedUrl && urls.length > 0) {
    selectedUrl = urls[0];
  }

  const extractedReference = !selectedUrl && isMessage ? extractReferenceFromText(trimmed) : null;

  const recommendedEvidenceType: 'RECEIPT_URL' | 'TRANSACTION_REFERENCE' = selectedUrl
    ? 'RECEIPT_URL'
    : 'TRANSACTION_REFERENCE';

  const recommendedValue = selectedUrl || extractedReference || trimmed;

  return {
    rawInput: trimmed,
    isMessage,
    extractedUrl: selectedUrl,
    isKnownBankUrl,
    detectedProvider,
    extractedReference,
    recommendedEvidenceType,
    recommendedValue,
  };
}
