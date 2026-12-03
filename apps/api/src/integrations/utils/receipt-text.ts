export interface ExtractedReceiptFields {
  amount: number | null;
  currency: string;
  receiverAccount: string | null;
  receiverName: string | null;
  senderName: string | null;
  transactionDate: Date | null;
  transactionStatus: string;
}

/**
 * Extracts normalized plain text from a PDF buffer using pdf-parse.
 */
export async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  try {
    const mod: any = await import('pdf-parse');
    const pdfParse = mod.default || mod;
    const data = await pdfParse(buffer);
    return (data?.text || '').replace(/\s+/g, ' ').trim();
  } catch {
    return '';
  }
}

/**
 * Detects whether an HTTP response (or uploaded file buffer) is a PDF vs HTML/text,
 * and returns clean, normalized plain text for receipt parsing.
 */
export async function extractReceiptResponseText(response: {
  contentType?: string;
  buffer?: Buffer;
  text: string;
}): Promise<string> {
  const isPdfHeader =
    response.buffer &&
    response.buffer.length >= 5 &&
    response.buffer.subarray(0, 5).toString('ascii') === '%PDF-';

  const isPdf =
    Boolean(response.contentType?.toLowerCase().includes('application/pdf')) ||
    Boolean(isPdfHeader) ||
    response.text.startsWith('%PDF-');

  if (isPdf && response.buffer) {
    const pdfText = await extractTextFromPdfBuffer(response.buffer);
    if (pdfText) return pdfText;
  }

  return response.text
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts standard Ethiopian digital receipt fields from normalized HTML/PDF text.
 */
export function parseCommonReceiptFields(cleanText: string): ExtractedReceiptFields {
  let amount: number | null = null;
  const amtMatch = cleanText.match(
    /(?:Settled\s*Amount|Paid\s*Amount|Total\s*Amount|Transfer\s*Amount|Amount|ETB|Birr)\s*[:]?\s*([\d,]+(?:\.\d{1,2})?)\s*(?:ETB|Birr)?/i
  );
  if (amtMatch && amtMatch[1]) {
    const parsed = parseFloat(amtMatch[1].replace(/,/g, ''));
    if (!isNaN(parsed) && parsed > 0) amount = parsed;
  } else {
    const suffixAmtMatch = cleanText.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:ETB|Birr)/i);
    if (suffixAmtMatch && suffixAmtMatch[1]) {
      const parsed = parseFloat(suffixAmtMatch[1].replace(/,/g, ''));
      if (!isNaN(parsed) && parsed > 0) amount = parsed;
    }
  }

  let receiverAccount: string | null = null;
  const recAccMatch = cleanText.match(
    /(?:Credited\s*(?:Party\s*)?Account(?:\s*No\.?)?|Beneficiary\s*Account|Receiver\s*(?:Account|Phone)|Account\s*Number|Paid\s*To\s*Account)\s*[:]?\s*([\d+*]{5,20})/i
  );
  if (recAccMatch && recAccMatch[1]) {
    receiverAccount = recAccMatch[1].trim();
  }

  let receiverName: string | null = null;
  const recNameMatch = cleanText.match(
    /(?:Credited\s*(?:Party\s*)?Name|Beneficiary\s*(?:Name)?|Receiver\s*(?:Name)?|Merchant\s*Name|Paid\s*To)\s*[:]?\s*([A-Za-z][A-Za-z\s.&-]{1,60}?)(?:\s{2,}|Account|Amount|Date|Status|TID|Ref|$)/i
  );
  if (recNameMatch && recNameMatch[1]) {
    receiverName = recNameMatch[1].trim();
  }

  let senderName: string | null = null;
  const senderMatch = cleanText.match(
    /(?:Payer\s*Name|Sender\s*Name|Remitter(?:\s*Name)?|Debited\s*(?:Customer|From)|From)\s*[:]?\s*([A-Za-z][A-Za-z\s.&-]{1,60}?)(?:\s{2,}|Account|Amount|Date|Status|TID|Ref|$)/i
  );
  if (senderMatch && senderMatch[1]) {
    senderName = senderMatch[1].trim();
  }

  let transactionDate: Date | null = null;
  const dateMatch = cleanText.match(
    /(?:Transaction\s*Date|Payment\s*Date|Date(?:\s*&\s*Time)?)\s*[:]?\s*(\d{2,4}[-/]\d{2}[-/]\d{2,4}(?:[\sT]\d{2}:\d{2}(?::\d{2})?)?)/i
  );
  if (dateMatch && dateMatch[1]) {
    const parsed = new Date(dateMatch[1].trim());
    if (!isNaN(parsed.getTime())) transactionDate = parsed;
  }

  const isFailed = /\b(FAILED|CANCELLED|REVERSED|REJECTED)\b/i.test(cleanText);
  const transactionStatus = isFailed
    ? 'FAILED'
    : amount !== null && amount > 0
    ? 'COMPLETED'
    : 'INCONCLUSIVE';

  return {
    amount,
    currency: 'ETB',
    receiverAccount,
    receiverName,
    senderName,
    transactionDate,
    transactionStatus,
  };
}
