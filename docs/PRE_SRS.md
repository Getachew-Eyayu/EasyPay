# Pre-Software Requirements Specification (Pre-SRS)
## EasyPay — Payment Verification as a Service (PVaaS)

**Document ID:** EASYPAY-PRESRS-1.0  
**Version:** 1.0  
**Date:** December 1, 2026  
**Status:** Baseline Analysis & Pre-Specification  

---

## 1. Purpose of This Document

This **Pre-SRS** captures the business context, stakeholder needs, system boundaries, operational constraints, feasibility assessment, high-level feature inventory, and codebase-verified technical gaps prior to formalizing the detailed **Software Requirements Specification (SRS)**. It establishes shared alignment among product owners, security reviewers, backend/frontend engineers, and integrating partner organizations.

---

## 2. Business Context & Problem Domain

### 2.1 Ethiopian Digital Payment Landscape
In Ethiopia, institutional and commercial payments predominantly occur via peer-to-peer or customer-to-merchant transfers across fragmented commercial banks and mobile money platforms (Commercial Bank of Ethiopia, CBE Birr, Telebirr, Bank of Abyssinia, Dashen Bank, eBirr / Coopay-Ebirr, Zemen Bank, Awash Bank, Wegagen Bank, Siinqee Bank, Safaricom M-Pesa, and Bunna Bank). Unlike card-scheme ecosystems with standardized acquiring gateways, Ethiopian merchants routinely share an account number or till/shortcode and rely on customers providing post-payment evidence (FT code, transaction number, receipt link, or screenshot).

### 2.2 Legacy Verification Failure Modes
- **Manual Slip Checking:** Prone to human fatigue, slow turnaround, and inability to detect sophisticated image manipulation.
- **Merchant Device / SMS-Forwarder Apps:** Dependent on an Android phone remaining powered on, connected to cellular/Wi-Fi networks, and unrestricted by OS battery savers; creates physical device security risks.
- **Unverified Client Claims:** Trusting frontend redirects (`returnUrl`) or raw OCR text enables trivial payment spoofing and replay attacks.

### 2.3 Product Vision
EasyPay provides a **phone-independent, multi-tenant, zero-trust verification gateway** that decouples payment execution (done by the customer inside their own bank/wallet app) from automated cryptographic/ledger verification (done server-side by EasyPay).

---

## 3. Stakeholder & User Persona Analysis

| Persona | Role / System Actor | Goals & Expectations | Key Touchpoints |
| :--- | :--- | :--- | :--- |
| **Merchant Owner** | `MERCHANT_OWNER` | Register organization, configure receiving accounts, manage live/sandbox API keys, review flagged transactions, monitor revenue metrics | Merchant Portal (`/`, `/providers`, `/api-keys`, `/transactions`) |
| **Merchant Staff** | `MERCHANT_STAFF` | Monitor incoming payment requests, inspect `REVIEW_REQUIRED` cases, verify individual slips manually when needed | Merchant Portal (`/payment-requests`, `/verify-payment`, `/transactions`) |
| **Integrating Developer** | `DEVELOPER` | Create payment requests/checkout sessions programmatically, test `MOCK-` flows in sandbox, verify HMAC webhook signatures | REST API (`/api/v1`), Swagger (`/api-docs`), `@easypay/sdk`, `easypay.py`, `/sandbox` |
| **Platform Super-Admin** | `ADMIN` | Monitor platform-wide volume and provider health, inspect global `AuditLog` entries, suspend or activate merchant tenants | Admin Console (`/admin`, `/api/v1/admin/*`) |
| **End Customer (Payer)** | External Public User | View exact amount and merchant receiving account, pay via preferred bank/wallet, submit reference/link/screenshot, receive instant confirmation | Hosted Checkout (`/pay/:sessionId`, `/checkout/:sessionId`) |
| **Merchant Backend / ERP** | External System | Receive asynchronous, tamper-proof `payment.verified` / `payment.failed` / `payment.review_required` notifications to fulfill orders | Webhook Listener (`POST` endpoint receiving `X-EasyPay-Signature`) |

---

## 4. System Boundary & High-Level Context

```
┌───────────────────────────┐         HTTPS (API Key / JWT)        ┌────────────────────────────────────┐
│  Merchant Backend / ERP   │ ───────────────────────────────────► │                                    │
│  (University, E-Commerce) │ ◄─────────────────────────────────── │          EASYPAY PVaaS             │
└───────────────────────────┘   HMAC-SHA256 Signed Webhooks        │                                    │
                                                                   │  • Auth & Multi-Tenant Isolation   │
┌───────────────────────────┐         HTTPS (Public Session)       │  • Payment Request & Checkout      │
│  End Customer Browser     │ ───────────────────────────────────► │  • OCR Reference Extraction        │
│  (Hosted Checkout UI)     │ ◄─────────────────────────────────── │  • Deterministic Matching Engine   │
└───────────────────────────┘   Status Polling & Safe Redirect     │  • SSRF-Guarded Provider Adapters  │
                                                                   │  • Audit & Analytics Store         │
┌───────────────────────────┐         HTTPS (JWT Auth)             │                                    │
│  Merchant / Admin Users   │ ───────────────────────────────────► │  PostgreSQL 16 (Prisma ORM)        │
└───────────────────────────┘                                      └─────────────────┬──────────────────┘
                                                                                     │ HTTPS (safeFetch)
                                                                                     ▼
                                                                   ┌────────────────────────────────────┐
                                                                   │ Ethiopian Bank & Wallet Endpoints  │
                                                                   │ (CBE, CBE Birr, BOA, Dashen, eBirr,│
                                                                   │  Zemen, Awash, Telebirr, M-Pesa,   │
                                                                   │  Wegagen, Siinqee, Bunna)          │
                                                                   └────────────────────────────────────┘
```

### 4.1 In-Boundary Responsibilities
- Tenant onboarding, RBAC, and API key management (`ep_test_...`, `ep_live_...`).
- Payment expectation lifecycle (`PaymentRequest`) and customer checkout orchestration (`CheckoutSession`).
- Multi-modal evidence ingestion (`TRANSACTION_REFERENCE`, `RECEIPT_URL`, `RECEIPT_UPLOAD`).
- Server-side querying of sanctioned Ethiopian banking receipt endpoints via `safeFetch`.
- Deterministic verification matching (amount in integer cents, currency, receiver account/name, freshness window, global deduplication).
- Asynchronous webhook dispatching, signature generation, and delivery logging.

### 4.2 Out-of-Boundary Responsibilities
- Holding customer funds, clearing interbank settlements, or initiating debits on customer bank accounts.
- Guaranteeing uptime of third-party bank receipt portals.
- Merchant-side order fulfillment logic after receiving a verified webhook.

---

## 5. Preliminary Functional & Non-Functional Needs

### 5.1 Preliminary Functional Capabilities
1. **PF-01 Multi-Tenant Identity & Access:** User registration/login, JWT access/refresh rotation, role enforcement (`ADMIN`, `MERCHANT_OWNER`, `MERCHANT_STAFF`, `DEVELOPER`), and tenant suspension.
2. **PF-02 Credential & Provider Configuration:** Issuing/revoking environment-scoped API keys and configuring per-provider receiving accounts and custom endpoints/timeouts.
3. **PF-03 Payment Request Lifecycle:** Creating, listing, querying, expiring, and cancelling payment requests with unique `(merchantId, reference)` enforcement.
4. **PF-04 Verification Engine & OCR Pipeline:** Supporting reference codes, receipt URLs, and receipt image uploads (Tesseract.js OCR) with strict hint-only handling.
5. **PF-05 Matching & Anti-Replay Rules:** Evaluating transaction status, exact/covered-overpayment cents math, currency, receiver account/suffix/name, time window, and global `(providerCode, normalizedReference)` uniqueness.
6. **PF-06 Branded Hosted Checkout:** Public session retrieval, dynamic provider form generation, evidence submission, live status polling, cancellation, and whitelisted redirect handling.
7. **PF-07 Webhook & SDK Ecosystem:** Endpoint registration, secret rotation, HMAC-SHA256 signing with timestamp replay protection, delivery audit logs, manual retry, and Node.js/Python/Drop-in Button SDKs.
8. **PF-08 Analytics, Sandbox & Admin Governance:** 7-day volume metrics, transaction ledger search, sandbox simulation (`MOCK-`/`TEST-`), and platform-wide admin monitoring.

### 5.2 Preliminary Non-Functional Expectations
- **Security:** Mandatory SSRF protection, timing-safe cryptographic comparisons, bcrypt password hashing, SHA-256 API key hashing, open-redirect prevention, and rate limiting.
- **Accuracy:** Zero floating-point arithmetic on currency comparisons (integer-cent calculations + PostgreSQL `Decimal(12, 2)`).
- **Reliability & Graceful Degradation:** Provider outages or geo-restrictions must yield `REVIEW_REQUIRED` or `FAILED` states without crashing or falsely verifying payments.
- **Maintainability:** Modular `PaymentProviderAdapter` pattern registered through `ProviderRegistry`.

---

## 6. Feasibility, Operational Constraints & Codebase Gap Analysis

An inspection of the current EasyPay repository (`apps/api`, `apps/web`, `apps/ecommerce`, `packages/shared`, `packages/sdk`) reveals a strong functional baseline alongside specific technical gaps that must be addressed in the formal SRS and subsequent engineering milestones:

### 6.1 Provider Integration Maturity Matrix (Observed in `apps/api/src/integrations/`)

| Provider | Adapter Status | Retrieval Mechanism | Known Constraints / Gaps |
| :--- | :--- | :--- | :--- |
| **CBE** | Production-Ready | JSON API (`Mb.cbe.com.et`) + `mbreciept.cbe.com.et` / `apps.cbe.com.et:100` token extraction | Requires case-sensitive `v2-...` token or receipt share URL; raw `FT` codes alone may be restricted by CBE |
| **CBEBIRR** | Active (HTML/PDF Parse) | `cbepay1.cbe.com.et/aureceipt?TID=...&PH=...` | Requires both `TID` and `payerPhone` (`PH`), or full `aureceipt` URL |
| **BOA** | Production-Ready | JSON API (`cs.bankofabyssinia.com/api/onlineSlip/getDetails`) | Requires reference + last 5 digits of merchant receiving account |
| **DASHEN** | Active (Regex HTML) | HTML scrape (`receipt.dashensuperapp.com/receipt/{token}` + legacy `receipts.dashenbanksc.com/receipt/{ref}`) | Regex parsing is sensitive to upstream HTML layout changes |
| **EBIRR** | Active (HTML/Text Parse) | `receipt.ebirr.com/{token}` (including `/nib/{token}`) | Case-sensitive receipt token; covers Coopay-Ebirr, NIB, and partner eBirr channels |
| **ZEMEN** | Active (HTML/Text Parse) | `share.zemenbank.com/{token}` | Dependent on Zemen share portal HTML/PDF text availability |
| **TELEBIRR** | Active (Geo-Restricted) | Bilingual HTML scrape (`transactioninfo.ethiotelecom.et/receipt/{ref}`) + SMS text fallback | Returns HTTP 403/451 outside Ethiopian telecom IP ranges (AS24757); maps to `REVIEW_REQUIRED` (`GEO_RESTRICTED`) |
| **AWASH** | Partial Implementation | Text fetch (`awashpay.awashbank.com:8225/{ref}`) | Extracts amount only; `receiverAccount` and `receiverName` are `null`, causing `MatchingRulesService` to flag live checks as `REVIEW_REQUIRED` |
| **WEGAGEN** | Partial Implementation | HTTP status check (`receipts.wegagenbanksc.com.et/receipt/{ref}`) | Checks HTTP `200 OK` and echoes `expectedAmount` without parsing amount or receiver account from response body |
| **SIINQEE** | Beta / Partial | HTTP status check (`receipts.siinqeebank.com:871/generate/{ref}`) | Checks HTTP `200 OK` and echoes `expectedAmount` without parsing amount or receiver account from response body |
| **MPESA** | Stubbed (Geo-Restricted) | Sandbox `MOCK-`/`TEST-` only; live returns `GEO_RESTRICTED` | Requires Safaricom Ethiopia IP whitelisting or authenticated Daraja/M-Pesa API credentials |
| **BUNNA** | `NOT_CONFIGURED` | Transparently returns `NOT_CONFIGURED` | Pending institutional endpoint agreement |

### 6.2 Observed Security & Infrastructure Gaps to Formalize in SRS
1. **DNS Rebinding & Webhook SSRF Hardening:** `ssrf.ts` validates URL hostnames against `ALLOWED_RECEIPT_DOMAINS` and private-IP regexes, but does not verify the DNS-resolved IP address prior to socket connection. Additionally, `WebhookService` should enforce runtime SSRF validation on outbound webhook URLs (not solely at Zod registration time) and verify TLS in production.
2. **Automated Webhook Retry Worker:** `WebhookDelivery` defines `nextRetryAt` and `attemptCount`, and `docker-compose.yml` provisions Redis 7, but no background queue/cron worker currently retries `FAILED` deliveries automatically; retries are manual via `POST /api/v1/webhooks/deliveries/:id/retry`.
3. **Admin Login Membership Coupling:** In `auth.service.ts`, `login()` currently rejects any user without a `MerchantMember` record (`if (!merchant || ...)`). A seeded platform `ADMIN` (`admin@easypay.et`) without a `MerchantMember` row cannot log in unless assigned a merchant membership or given an admin-specific login path.
4. **SDK & Demo Signature Hardening:** `packages/sdk/src/index.ts` compares webhook signatures with `===` instead of `crypto.timingSafeEqual`, and `apps/ecommerce/server.js` logs a warning on invalid signature rather than returning HTTP `401`.
5. **Upload Format & Documentation Alignment:** Multer (`upload.ts`) accepts `image/jpeg`, `image/png`, and `image/webp` up to 5 MB, whereas `docs/HOSTED_CHECKOUT.md` also lists PDF. `README.md` cites 5 test suites / 28 tests whereas 6 test suites / 53 tests exist and pass. Legacy `dist/` artifacts (`sms.controller.js`, etc.) and unused `smsIngestionRateLimiter` should be cleaned up.
6. **Future Expansion Opportunities:** Additional institutions (`ZamZam Bank` via `receipt.zamzambank.com.et`, `Amhara Bank`, `Abay Bank`, `Hibret Bank`, `Enat Bank`, `Kacha`, `HelloCash`) and licensed payment gateways (`Chapa`, `SantimPay`, `ArifPay`, `YagoutPay`) can be added via Playwright/PDF extraction or official gateway API adapters.

---

## 7. Readiness Decision for Formal SRS

Based on this Pre-SRS analysis, the project is **approved to proceed to formal SRS specification**, incorporating:
1. Full formalization of all currently implemented APIs, data models, state machines, and UI portals.
2. Explicit requirement IDs addressing the identified Phase 2/3 hardening items (deep parsing for Awash/Wegagen/Siinqee, automated webhook retry worker, admin authentication decoupling, DNS-level SSRF protection, and live merchant manual approval/rejection endpoints for `REVIEW_REQUIRED` transactions).
