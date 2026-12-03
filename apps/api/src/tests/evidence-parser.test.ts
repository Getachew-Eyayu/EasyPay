import { parsePastedReceiptMessage } from '@easypay/shared';

describe('SMS & Message Receipt Link Extraction', () => {
  it('should extract CBE receipt URL from a copied bank SMS message and strip trailing punctuation', () => {
    const sms =
      'Dear Customer, You have transferred ETB 1,250.00 to GETACHEW on 01/12/2026. View receipt: https://mbreciept.cbe.com.et/v2-AbCdEf12345.';

    const parsed = parsePastedReceiptMessage(sms);

    expect(parsed.isMessage).toBe(true);
    expect(parsed.isKnownBankUrl).toBe(true);
    expect(parsed.detectedProvider).toBe('CBE');
    expect(parsed.extractedUrl).toBe('https://mbreciept.cbe.com.et/v2-AbCdEf12345');
    expect(parsed.recommendedEvidenceType).toBe('RECEIPT_URL');
    expect(parsed.recommendedValue).toBe('https://mbreciept.cbe.com.et/v2-AbCdEf12345');
  });

  it('should extract CBE Birr aureceipt link with query params from pasted SMS', () => {
    const sms =
      'You have paid 500.00 Birr via CBE Birr. Receipt link: https://cbepay1.cbe.com.et/aureceipt?TID=DTS1234567&PH=251911223344!';

    const parsed = parsePastedReceiptMessage(sms);

    expect(parsed.detectedProvider).toBe('CBEBIRR');
    expect(parsed.extractedUrl).toBe(
      'https://cbepay1.cbe.com.et/aureceipt?TID=DTS1234567&PH=251911223344'
    );
    expect(parsed.recommendedEvidenceType).toBe('RECEIPT_URL');
  });

  it('should extract Telebirr and eBirr URLs from multi-line SMS text', () => {
    const telebirrSms = `Dear Customer,
You have transferred ETB 200.00 successfully.
Receipt: https://transactioninfo.ethiotelecom.et/receipt/RA26052ABC`;

    const ebirrSms =
      'Transfer completed. Open https://receipt.ebirr.com/nib/xYz987Token to download slip.';

    const p1 = parsePastedReceiptMessage(telebirrSms);
    expect(p1.detectedProvider).toBe('TELEBIRR');
    expect(p1.extractedUrl).toBe('https://transactioninfo.ethiotelecom.et/receipt/RA26052ABC');

    const p2 = parsePastedReceiptMessage(ebirrSms);
    expect(p2.detectedProvider).toBe('EBIRR');
    expect(p2.extractedUrl).toBe('https://receipt.ebirr.com/nib/xYz987Token');
  });

  it('should extract transaction reference when pasted SMS has no URL', () => {
    const sms =
      'Dear Customer, your transfer of ETB 350.00 is completed. Transaction Number: RA26052ABC. Thank you.';

    const parsed = parsePastedReceiptMessage(sms);

    expect(parsed.extractedUrl).toBeNull();
    expect(parsed.extractedReference).toBe('RA26052ABC');
    expect(parsed.recommendedEvidenceType).toBe('TRANSACTION_REFERENCE');
    expect(parsed.recommendedValue).toBe('RA26052ABC');
  });

  it('should preserve direct mock or reference codes unchanged', () => {
    const pMock = parsePastedReceiptMessage('MOCK-CBE-98214');
    expect(pMock.isMessage).toBe(false);
    expect(pMock.extractedUrl).toBeNull();
    expect(pMock.recommendedValue).toBe('MOCK-CBE-98214');

    const pToken = parsePastedReceiptMessage('v2-CaseSensitiveToken99');
    expect(pToken.recommendedValue).toBe('v2-CaseSensitiveToken99');
  });
});
