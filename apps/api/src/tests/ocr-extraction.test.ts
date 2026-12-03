import { ocrService } from '../services/ocr.service';

describe('OCR Receipt Extraction & Parsing', () => {
  it('should identify Commercial Bank of Ethiopia and extract FT reference and amount', () => {
    const rawOcrText = `
      COMMERCIAL BANK OF ETHIOPIA
      Mobile Banking Digital Receipt
      Transaction Reference: FT263270ABC
      Amount: ETB 2,000.00
      Beneficiary: Addis Ababa University
      Account: 1000123456789
      Date: 25/11/2026
    `;

    const result = ocrService.parseReceiptText(rawOcrText, 0.95);

    expect(result.detectedProvider).toBe('CBE');
    expect(result.extractedReference).toBe('FT263270ABC');
    expect(result.extractedAmount).toBe(2000.0);
    expect(result.extractedCurrency).toBe('ETB');
  });

  it('should identify Telebirr and extract RA reference and amount', () => {
    const rawOcrText = `
      Ethio Telecom - Telebirr
      Transfer Completed
      Trans ID: RA26052ABC
      Amount: 1,500.00 ETB
      Recipient: AAU Student Accounts
      Remark: STUDENT-001
    `;

    const result = ocrService.parseReceiptText(rawOcrText, 0.9);

    expect(result.detectedProvider).toBe('TELEBIRR');
    expect(result.extractedReference).toBe('RA26052ABC');
    expect(result.extractedAmount).toBe(1500.0);
  });

  it('should identify Bank of Abyssinia and extract reference', () => {
    const rawOcrText = `
      Bank of Abyssinia (BOA)
      Online Slip Details
      Txn ID: FT24089A888
      Amount: ETB 3,500.00
      Credited To: 1029384756
    `;

    const result = ocrService.parseReceiptText(rawOcrText, 0.88);

    expect(result.detectedProvider).toBe('BOA');
    expect(result.extractedReference).toBe('FT24089A888');
    expect(result.extractedAmount).toBe(3500.0);
  });

  it('should identify CBE Birr and extract DTS reference and amount', () => {
    const rawOcrText = `
      CBE Birr Payment Receipt
      Transaction ID: DTS98765432
      Amount: ETB 500.00
      Paid To: AAU Bookstore
    `;

    const result = ocrService.parseReceiptText(rawOcrText, 0.92);

    expect(result.detectedProvider).toBe('CBEBIRR');
    expect(result.extractedReference).toBe('DTS98765432');
    expect(result.extractedAmount).toBe(500.0);
  });

  it('should handle unreadable receipt image gracefully without inventing references', () => {
    const rawOcrText = 'Blurry unreadable text... cannot recognize words';

    const result = ocrService.parseReceiptText(rawOcrText, 0.1);

    expect(result.detectedProvider).toBeNull();
    expect(result.extractedReference).toBeNull();
    expect(result.extractedAmount).toBeNull();
  });
});
