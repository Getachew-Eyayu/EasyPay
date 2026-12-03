# EasyPay Architecture & Technical Specification

## 1. Overview
**EasyPay** is a centralized, multi-tenant **Payment Verification as a Service (PVaaS)** platform designed specifically for Ethiopian financial institutions, universities, enterprises, and online platforms.

EasyPay operates **independently of merchants' mobile phones, Android SMS-forwarding apps, and background notification monitors**. EasyPay communicates directly with Ethiopian bank receipt verification endpoints, parses digital receipt links, or extracts candidate references from uploaded receipts to verify transactions independently and securely.

---

## 2. Core Architectural Principles

```
┌────────────────────────────────────────────────────────────────────────┐
│                          EASYPAY PVaaS PLATFORM                        │
│                                                                        │
│   ┌───────────────────┐    ┌───────────────────┐   ┌────────────────┐  │
│   │   REST API Layer  │    │  Merchant Portal  │   │ Swagger / Docs │  │
│   │ (Zod, JWT, APIKey)│    │ (React + Vite UI) │   │  (/api-docs)   │  │
│   └─────────┬─────────┘    └─────────┬─────────┘   └────────┬───────┘  │
│             └────────────────┬───────┘                      │          │
│                              ▼                              │          │
│             ┌─────────────────────────────────┐             │          │
│             │    Payment Verification Engine  │◄────────────┘          │
│             └────────┬───────────────┬────────┘                        │
│                      │               │                                 │
│           ┌──────────▼─────┐   ┌─────▼──────────┐                      │
│           │ Matching Rules │   │  OCR Service   │                      │
│           │ Engine (Cents) │   │ (Tesseract.js) │                      │
│           └────────────────┘   └────────────────┘                      │
│                      │                                                 │
│                      ▼                                                 │
│             ┌─────────────────────────────────┐                        │
│             │    Provider Integration Layer   │                        │
│             │  (SSRF Guard + Banking Adapters)│                        │
│             └─┬───┬───┬───┬───┬───┬───┬───┬───┘                        │
└───────────────┼───┼───┼───┼───┼───┼───┼───┼────────────────────────────┘
                │   │   │   │   │   │   │   │
                ▼   ▼   ▼   ▼   ▼   ▼   ▼   ▼
             [CBE][BOA][Dashen][Awash][Telebirr][MPesa][Wegagen][Siinqee]
```

### A. Phone-Independent Direct Verification
- Eliminates Android background services, SMS forwarding latency, battery failures, and phone connection dropouts.
- Communicates directly with public digital receipt endpoints across Ethiopian banks and mobile wallets.

### B. Untrusted Evidence & Verification Enforcement
- Uploaded receipt screenshots, SMS messages, and customer-submitted text are **never proof of payment**.
- They serve solely as sources of transaction hints (provider name, reference number, expected amount).
- EasyPay only marks a payment as `VERIFIED` when the relevant provider endpoint confirms the transaction and all matching rules pass.

### C. Strict Multi-Tenancy & Data Isolation
- Every merchant entity (`Merchant`) maintains strictly isolated payment requests, transactions, receiving accounts, API keys, and webhook endpoints.
- All query layers require explicit `merchantId` scoping. A merchant can never access or query another merchant's records.

### D. Server-Side Request Forgery (SSRF) Protection
- Direct bank endpoint queries and receipt link verifications pass through an SSRF security guard (`safeFetch`).
- Only pre-sanctioned Ethiopian banking and telecommunication domains are permitted (`cbe.com.et`, `bankofabyssinia.com`, `dashenbanksc.com`, `awashbank.com`, `ethiotelecom.et`, `safaricom.et`, etc.).
- Internal subnets (`127.0.0.1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), local loopbacks, and cloud metadata services (`169.254.169.254`) are strictly blocked.

### E. Exact Precision Financial Matching
- Currency precision: Handled in integer cents (`Math.round(amount * 100)`) and stored in PostgreSQL using Prisma `Decimal @db.Decimal(12, 2)`.
- Eliminates floating-point comparison anomalies (e.g. `0.1 + 0.2 !== 0.3`).
- Receiver account matching supports exact account numbers or masked suffix matching (`1000****6789`).

### F. Idempotent Deduplication
- Database uniqueness constraint: `@@unique([providerCode, normalizedReference])` on the `Transaction` table.
- Once a transaction reference is used to verify a payment, any subsequent attempt with the same reference is immediately flagged as a duplicate, preventing replay and double-spending attacks.

### G. Webhook Security & Dispatching
- Webhooks are dispatched with an `HMAC-SHA256` signature in the `X-EasyPay-Signature` header computed as:
  $$\text{Signature} = \text{HMAC-SHA256}(\text{timestamp} + "." + \text{payload}, \text{secret})$$
- A timestamp header (`X-EasyPay-Timestamp`) prevents replay attacks (tolerance: 5 minutes).
- Timing-safe comparisons (`crypto.timingSafeEqual`) prevent side-channel timing attacks.

---

## 3. Verification State Machine

```
   [ Customer Initiates Payment ]
                  │
                  ▼
         [ PENDING REQUEST ]
                  │
        (Submit Evidence)
                  │
                  ▼
     [ VERIFICATION ENGINE ]
         /        |        \
        /         |         \
 (Match Pass) (Mismatch) (Provider Down/Ambiguous)
      /           |           \
     ▼            ▼            ▼
 [VERIFIED]  [UNVERIFIED]  [REVIEW_REQUIRED]
```

- **PENDING**: Payment request created, awaiting payment and evidence submission.
- **VERIFIED**: Provider receipt endpoint confirmed transaction; amount, currency, receiver account, freshness, and uniqueness all matched.
- **UNVERIFIED**: Evidence query failed, reference not found at bank, or matching rules failed.
- **REVIEW_REQUIRED**: Provider endpoint temporarily unavailable, geo-restricted, or ambiguous transaction data requiring manual merchant review.
- **EXPIRED**: Payment request window elapsed before verification.
- **CANCELLED**: Explicitly voided by merchant before payment.
