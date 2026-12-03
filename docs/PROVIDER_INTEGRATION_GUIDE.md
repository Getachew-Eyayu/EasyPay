# EasyPay Provider Integration Guide & Bank Endpoint Reference

This guide provides technical specifications for integrating Ethiopian banking and payment provider receipt verification endpoints into EasyPay.

---

## 1. Provider Adapter Architecture

Each provider integration is encapsulated in an isolated adapter class implementing the `PaymentProviderAdapter` interface:

```typescript
export interface PaymentProviderAdapter {
  readonly providerCode: string;
  readonly displayName: string;
  readonly isConfigured: boolean;
  readonly isGeoRestricted: boolean;

  extractReferenceFromUrl?(url: string): string | null;

  verifyTransaction(
    input: ProviderVerificationInput
  ): Promise<ProviderVerificationResult>;
}
```

Adapters are registered with `ProviderRegistry` (`apps/api/src/integrations/registry.ts`).

---

## 2. Ethiopian Bank Endpoints Research Summary

### Commercial Bank of Ethiopia (CBE)
- **Primary Endpoint**: `https://Mb.cbe.com.et/api/v1/transactions/public/transaction-detail/{REFERENCE}`
- **Digital Receipt Web URL**: `https://mbreciept.cbe.com.et/{REFERENCE}`
- **Legacy Verification Portal**: `https://apps.cbe.com.et:100/?id={REFERENCE}`
- **Transaction Identifier**: `v2-...` token (case-sensitive) or FT reference code (e.g., `FT263270ABC`).
- **Format**: JSON response providing transaction amount, beneficiary name, beneficiary account, and timestamp.

### CBE Birr (Commercial Bank Wallet)
- **Primary Endpoint**: `https://cbepay1.cbe.com.et/aureceipt?TID={TID}&PH={PAYER_PHONE}`
- **Required Parameters**: `TID` (10–11 character transaction ID, e.g. `DTS...`) and `PH` (`payerPhone` in `2519...` or `09...` format), or the full `aureceipt` share link.
- **Format**: Digital receipt slip parsed via `CbeBirrPaymentAdapter`.

### Bank of Abyssinia (BOA)
- **Primary Endpoint**: `https://cs.bankofabyssinia.com/api/onlineSlip/getDetails/?id={REFERENCE}{ACCOUNT_LAST_5}`
- **Required Parameters**:
  - `id`: Concatenation of the transaction reference and the last 5 digits of the merchant receiving account.
- **Format**: JSON containing amount, credit/debit status, transaction date, and sender/receiver records.

### Dashen Bank
- **Primary Endpoint (SuperApp)**: `https://receipt.dashensuperapp.com/receipt/{TOKEN}`
- **Legacy Endpoint**: `https://receipts.dashenbanksc.com/receipt/{REFERENCE}`
- **Transaction Identifier**: SuperApp receipt token or legacy FT reference code.
- **Format**: Server-rendered HTML slip parsed via regex extraction.

### eBirr / Coopay-Ebirr (Coopbank, NIB & Partner Wallets)
- **Primary Endpoint**: `https://receipt.ebirr.com/{TOKEN}` (and sub-paths such as `https://receipt.ebirr.com/nib/{TOKEN}`)
- **Transaction Identifier**: Case-sensitive receipt token or full `receipt.ebirr.com` URL.
- **Format**: Digital receipt page parsed via `EbirrPaymentAdapter`.

### Zemen Bank
- **Primary Endpoint**: `https://share.zemenbank.com/{TOKEN}`
- **Transaction Identifier**: Zemen digital share token or full `share.zemenbank.com` link.
- **Format**: Shareable web/PDF receipt parsed via `ZemenPaymentAdapter`.

### Awash Bank
- **Primary Endpoint**: `https://awashpay.awashbank.com:8225/-{REFERENCE}-{TOKEN}`
- **Transaction Identifier**: Transaction reference and share link token.
- **Format**: Digital verification record.

### Ethio Telecom (Telebirr)
- **Primary Endpoint**: `https://transactioninfo.ethiotelecom.et/receipt/{REFERENCE}`
- **Transaction Identifier**: `RA` or `DET` reference (e.g., `RA26052ABC`).
- **Network Restriction**: Geo-restricted to Ethiopian telecommunication subnets (AS24757 / Ethio Telecom). Requests from external international IP addresses receive HTTP 403 / 451. Classified as `isGeoRestricted: true` in EasyPay; ambiguous external responses return `REVIEW_REQUIRED`.

### Safaricom M-Pesa Ethiopia
- **Primary Endpoint**: M-Pesa online verification gateway.
- **Transaction Identifier**: Safaricom M-Pesa transaction reference.

### Wegagen Bank
- **Primary Endpoint**: Wegagen digital receipt gateway.
- **Transaction Identifier**: Wegagen transaction code.

### Siinqee Bank
- **Primary Endpoint**: Siinqee Bank digital slip generator.
- **Transaction Identifier**: Transaction identifier.

### Bunna Bank
- **Status**: Designated `NOT_CONFIGURED` (`isConfigured: false`).
- Returns structured `NOT_CONFIGURED` error code until bank endpoint access is established.

---

## 3. Server-Side Request Forgery (SSRF) Guard

Every outgoing bank query **must** pass through `safeFetch` (`apps/api/src/integrations/utils/ssrf.ts`):

- **Allowed Domain Suffixes**:
  - `.cbe.com.et` (includes `Mb.cbe.com.et`, `mbreciept.cbe.com.et`, `apps.cbe.com.et`, `cbepay1.cbe.com.et`)
  - `.bankofabyssinia.com`
  - `.dashenbanksc.com` & `.dashensuperapp.com`
  - `.awashbank.com`
  - `.ethiotelecom.et`
  - `.safaricom.et`
  - `.ebirr.com`
  - `.zemenbank.com`
  - `.nibbank.com.et`
  - `.zamzambank.com.et`
  - `.wegagenbanksc.com.et`
  - `.siinqeebank.com`
  - `.bunnabanksc.com`
- **Blocked Targets**:
  - Loopbacks: `127.0.0.1`, `localhost`
  - Private subnets: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`
  - Link-local and cloud metadata: `169.254.169.254`
  - Non-HTTP(S) protocols (`file://`, `gopher://`, `ftp://`)

---

## 4. OCR Extraction Rules

EasyPay uses pure JS/WASM OCR (`Tesseract.js`) strictly for **candidate reference and amount extraction**:

```typescript
const result = ocrService.parseReceiptText(ocrText, confidence);
```

**Rule**: OCR extraction output is never proof of payment. It is only used to extract candidate identifiers to query the bank's receipt endpoint.
