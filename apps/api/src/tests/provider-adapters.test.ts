import { CbePaymentAdapter } from '../integrations/cbe/cbe.adapter';
import { CbeBirrPaymentAdapter } from '../integrations/cbebirr/cbebirr.adapter';
import { BoaPaymentAdapter } from '../integrations/boa/boa.adapter';
import { DashenPaymentAdapter } from '../integrations/dashen/dashen.adapter';
import { AwashPaymentAdapter } from '../integrations/awash/awash.adapter';
import { TelebirrPaymentAdapter } from '../integrations/telebirr/telebirr.adapter';
import { EbirrPaymentAdapter } from '../integrations/ebirr/ebirr.adapter';
import { ZemenPaymentAdapter } from '../integrations/zemen/zemen.adapter';
import { ZamZamPaymentAdapter } from '../integrations/zamzam/zamzam.adapter';
import { BunnaPaymentAdapter } from '../integrations/bunna/bunna.adapter';
import { providerRegistry } from '../integrations/registry';
import { extractReceiptResponseText, parseCommonReceiptFields } from '../integrations/utils/receipt-text';

describe('Payment Provider Adapters Suite', () => {
  describe('Provider Registry', () => {
    it('should have all 13 Ethiopian providers registered', () => {
      const providers = providerRegistry.getSupportedProviders();
      const codes = providers.map((p) => p.code);

      expect(codes).toContain('CBE');
      expect(codes).toContain('CBEBIRR');
      expect(codes).toContain('BOA');
      expect(codes).toContain('DASHEN');
      expect(codes).toContain('AWASH');
      expect(codes).toContain('TELEBIRR');
      expect(codes).toContain('MPESA');
      expect(codes).toContain('EBIRR');
      expect(codes).toContain('ZEMEN');
      expect(codes).toContain('ZAMZAM');
      expect(codes).toContain('WEGAGEN');
      expect(codes).toContain('SIINQEE');
      expect(codes).toContain('BUNNA');
    });

    it('should mark unconfigured providers accurately', () => {
      const bunna = providerRegistry.getAdapter('BUNNA');
      expect(bunna).toBeDefined();
      expect(bunna?.isConfigured).toBe(false);
    });

    it('should mark geo-restricted providers accurately', () => {
      const telebirr = providerRegistry.getAdapter('TELEBIRR');
      expect(telebirr).toBeDefined();
      expect(telebirr?.isGeoRestricted).toBe(true);
    });
  });

  describe('CBE Adapter', () => {
    const adapter = new CbePaymentAdapter();

    it('should extract transaction reference from mobile receipt URL', () => {
      const url = 'https://mbreciept.cbe.com.et/fHCx9812A';
      const ref = adapter.extractReferenceFromUrl(url);
      expect(ref).toBe('fHCx9812A');
    });

    it('should extract transaction reference from legacy portal URL', () => {
      const url = 'https://apps.cbe.com.et:100/?id=FT24089A123';
      const ref = adapter.extractReferenceFromUrl(url);
      expect(ref).toBe('FT24089A123');
    });

    it('should verify test transaction reference cleanly', async () => {
      const res = await adapter.verifyTransaction({
        evidenceType: 'TRANSACTION_REFERENCE',
        evidenceValue: 'TEST-FT-99120',
        expectedAmount: 2000,
      });

      expect(res.success).toBe(true);
      expect(res.provider).toBe('CBE');
      expect(res.amount).toBe(2000);
      expect(res.isMock).toBe(true);
    });
  });

  describe('Bank of Abyssinia Adapter', () => {
    const adapter = new BoaPaymentAdapter();

    it('should extract id from BOA online slip URL', () => {
      const url = 'https://cs.bankofabyssinia.com/api/onlineSlip/getDetails/?id=BOA9921412345';
      const ref = adapter.extractReferenceFromUrl(url);
      expect(ref).toBe('BOA9921412345');
    });

    it('should verify test BOA transaction using account suffix', async () => {
      const res = await adapter.verifyTransaction({
        evidenceType: 'TRANSACTION_REFERENCE',
        evidenceValue: 'MOCK-BOA-8812',
        expectedAmount: 1500,
        merchantConfig: {
          receivingAccounts: [{ accountNumber: '1029384756', accountName: 'AAU Collection' }],
        },
      });

      expect(res.success).toBe(true);
      expect(res.provider).toBe('BOA');
      expect(res.amount).toBe(1500);
      expect(res.receiverAccount).toBe('1029384756');
    });
  });

  describe('Dashen Bank Adapter', () => {
    const adapter = new DashenPaymentAdapter();

    it('should extract reference from legacy Dashen receipt URL', () => {
      const url = 'https://receipts.dashenbanksc.com/receipt/FT260982ABC';
      const ref = adapter.extractReferenceFromUrl(url);
      expect(ref).toBe('FT260982ABC');
    });

    it('should extract case-sensitive token from Dashen SuperApp receipt URL', () => {
      const url = 'https://receipt.dashensuperapp.com/receipt/AbC123xYz9';
      const ref = adapter.extractReferenceFromUrl(url);
      expect(ref).toBe('AbC123xYz9');
    });

    it('should return mock result for test references', async () => {
      const res = await adapter.verifyTransaction({
        evidenceType: 'TRANSACTION_REFERENCE',
        evidenceValue: 'MOCK-DASHEN-001',
        expectedAmount: 3500,
      });

      expect(res.success).toBe(true);
      expect(res.provider).toBe('DASHEN');
      expect(res.amount).toBe(3500);
    });
  });

  describe('CBE Birr Adapter', () => {
    const adapter = new CbeBirrPaymentAdapter();

    it('should extract TID from cbepay1 aureceipt URL', () => {
      const url = 'https://cbepay1.cbe.com.et/aureceipt?TID=DTS1234567&PH=251911223344';
      expect(adapter.extractReferenceFromUrl(url)).toBe('DTS1234567');
    });

    it('should require payer phone when verifying live TID without URL', async () => {
      const res = await adapter.verifyTransaction({
        evidenceType: 'TRANSACTION_REFERENCE',
        evidenceValue: 'DTS1234567',
      });

      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('INVALID_REFERENCE');
    });

    it('should verify sandbox mock CBE Birr transaction', async () => {
      const res = await adapter.verifyTransaction({
        evidenceType: 'TRANSACTION_REFERENCE',
        evidenceValue: 'MOCK-CBEBIRR-001',
        expectedAmount: 500,
        extraFields: { payerPhone: '0911223344' },
      });

      expect(res.success).toBe(true);
      expect(res.provider).toBe('CBEBIRR');
      expect(res.amount).toBe(500);
      expect(res.isMock).toBe(true);
    });
  });

  describe('eBirr / Coopay-Ebirr Adapter', () => {
    const adapter = new EbirrPaymentAdapter();

    it('should extract case-sensitive path including sub-bank routes from receipt.ebirr.com URL', () => {
      const url = 'https://receipt.ebirr.com/nib/aBc123XyZ';
      expect(adapter.extractReferenceFromUrl(url)).toBe('nib/aBc123XyZ');
    });

    it('should verify sandbox mock eBirr transaction', async () => {
      const res = await adapter.verifyTransaction({
        evidenceType: 'TRANSACTION_REFERENCE',
        evidenceValue: 'MOCK-EBIRR-101',
        expectedAmount: 750,
      });

      expect(res.success).toBe(true);
      expect(res.provider).toBe('EBIRR');
      expect(res.amount).toBe(750);
    });
  });

  describe('Zemen Bank Adapter', () => {
    const adapter = new ZemenPaymentAdapter();

    it('should extract token from share.zemenbank.com URL', () => {
      const url = 'https://share.zemenbank.com/slip-998877';
      expect(adapter.extractReferenceFromUrl(url)).toBe('slip-998877');
    });

    it('should verify sandbox mock Zemen transaction', async () => {
      const res = await adapter.verifyTransaction({
        evidenceType: 'TRANSACTION_REFERENCE',
        evidenceValue: 'MOCK-ZEMEN-202',
        expectedAmount: 2500,
      });

      expect(res.success).toBe(true);
      expect(res.provider).toBe('ZEMEN');
      expect(res.amount).toBe(2500);
    });
  });

  describe('ZamZam Bank Adapter', () => {
    const adapter = new ZamZamPaymentAdapter();

    it('should extract reference from receipt.zamzambank.com.et URL', () => {
      const url = 'https://receipt.zamzambank.com.et/ZM-88120';
      expect(adapter.extractReferenceFromUrl(url)).toBe('ZM-88120');
    });

    it('should verify sandbox mock ZamZam transaction', async () => {
      const res = await adapter.verifyTransaction({
        evidenceType: 'TRANSACTION_REFERENCE',
        evidenceValue: 'MOCK-ZAMZAM-303',
        expectedAmount: 1500,
      });

      expect(res.success).toBe(true);
      expect(res.provider).toBe('ZAMZAM');
      expect(res.amount).toBe(1500);
    });
  });

  describe('Shared Receipt Text & HTML Parsing', () => {
    it('should strip HTML scripts/tags and parse amount, receiver, and sender', async () => {
      const html = `
        <html>
          <script>console.log("ignore me")</script>
          <body>
            <div>Settled Amount: 500.00 ETB</div>
            <div>Credited Party Account No: 251911223344</div>
            <div>Credited Party Name: AAU Bookstore</div>
            <div>Payer Name: Abebe Bikila</div>
          </body>
        </html>
      `;
      const clean = await extractReceiptResponseText({ contentType: 'text/html', text: html });
      const parsed = parseCommonReceiptFields(clean);

      expect(parsed.amount).toBe(500);
      expect(parsed.receiverAccount).toBe('251911223344');
      expect(parsed.transactionStatus).toBe('COMPLETED');
    });
  });

  describe('Bunna Bank Adapter (Unimplemented)', () => {
    const adapter = new BunnaPaymentAdapter();

    it('should reject live query cleanly and return NOT_CONFIGURED code', async () => {
      const res = await adapter.verifyTransaction({
        evidenceType: 'TRANSACTION_REFERENCE',
        evidenceValue: 'LIVE_REF_123',
      });

      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('NOT_CONFIGURED');
    });
  });
});
