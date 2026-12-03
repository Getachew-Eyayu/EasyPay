# Software Requirements Specification (SRS)
## EasyPay — Payment Verification as a Service (PVaaS)

**Document ID:** EASYPAY-SRS-1.0  
**Standard Alignment:** IEEE Std 830 / ISO/IEC/IEEE 29148  
**Version:** 1.0  
**Date:** December 1, 2026  
**System Version:** EasyPay PVaaS v2.0 (`@easypay/api` v1.0.0, `@easypay/web` v1.0.0, `@easypay/sdk`)

> **Requirement Status Convention:**  
> - `[IMPLEMENTED]` — Verified present in the current codebase (`apps/api`, `apps/web`, `packages/*`).  
> - `[ENHANCEMENT]` — Target hardening/completion requirement identified during codebase audit for Phase 2/3 delivery.

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the complete functional, non-functional, interface, security, and data requirements for **EasyPay**, a multi-tenant **Payment Verification as a Service (PVaaS)** platform built for Ethiopian financial workflows. It serves as the authoritative specification for engineering, QA testing, security auditing, and enterprise integration.

### 1.2 Scope
EasyPay enables organizations (universities, e-commerce stores, airlines, SaaS platforms, utilities, and government entities) to automate verification of bank transfers and mobile-money payments across Ethiopian financial providers without operating merchant mobile phones or SMS-forwarding applications.

The system encompasses:
1. **PVaaS REST API & Verification Engine** (`apps/api`, default port `4000`)
2. **Merchant Dashboard & Hosted Checkout UI** (`apps/web`, default port `5173`)
3. **Shared Domain Contracts & Official SDKs** (`packages/shared`, `packages/sdk` for Node.js/TypeScript and Python, plus `easypay-button.js`)
4. **Reference E-Commerce Integration** (`apps/ecommerce` "Sheger Market", default port `5000`)

### 1.3 Definitions, Acronyms, and Abbreviations
- **PVaaS:** Payment Verification as a Service.
- **ETB:** Ethiopian Birr (default currency).
- **FT Code:** Funds Transfer reference code issued by Ethiopian commercial banks (e.g., `FT263344JKQC`).
- **OCR:** Optical Character Recognition (implemented via `Tesseract.js` WASM).
- **SSRF:** Server-Side Request Forgery.
- **HMAC:** Hash-based Message Authentication Code (`HMAC-SHA256`).
- **RBAC:** Role-Based Access Control.
- **DTO:** Data Transfer Object.

### 1.4 References
- [ARCHITECTURE.md](file:///c:/Users/HP/Desktop/INSA/EasyPay/docs/ARCHITECTURE.md)
- [DEVELOPER_API.md](file:///c:/Users/HP/Desktop/INSA/EasyPay/docs/DEVELOPER_API.md)
- [HOSTED_CHECKOUT.md](file:///c:/Users/HP/Desktop/INSA/EasyPay/docs/HOSTED_CHECKOUT.md)
- [PROVIDER_INTEGRATION_GUIDE.md](file:///c:/Users/HP/Desktop/INSA/EasyPay/docs/PROVIDER_INTEGRATION_GUIDE.md)
- [PROJECT_PROPOSAL.md](file:///c:/Users/HP/Desktop/INSA/EasyPay/docs/PROJECT_PROPOSAL.md)
- [PRE_SRS.md](file:///c:/Users/HP/Desktop/INSA/EasyPay/docs/PRE_SRS.md)
- [schema.prisma](file:///c:/Users/HP/Desktop/INSA/EasyPay/apps/api/prisma/schema.prisma)

---

## 2. Overall Description

### 2.1 Product Perspective
EasyPay sits as a trusted verification middleware between **Merchant Applications**, **End Customers**, and **Ethiopian Banking / Mobile-Money Receipt Endpoints**. EasyPay does not hold funds or initiate bank debits; instead, it issues payment expectations (`PaymentRequest`), optionally hosts the customer evidence-collection flow (`CheckoutSession`), independently queries bank receipt portals via SSRF-guarded HTTP requests (`safeFetch`), applies deterministic matching rules (`MatchingRulesService`), and emits cryptographically signed webhooks (`WebhookService`).

### 2.2 Product Functions Summary
1. Multi-tenant merchant registration, JWT authentication, and RBAC (`ADMIN`, `MERCHANT_OWNER`, `MERCHANT_STAFF`, `DEVELOPER`).
2. Environment-scoped API key lifecycle (`ep_test_` for `SANDBOX`, `ep_live_` for `PRODUCTION`).
3. Merchant receiving account management and per-provider endpoint/timeout overrides.
4. Payment Request creation, listing, lookup, expiry checking, and cancellation.
5. Multi-evidence payment verification (`TRANSACTION_REFERENCE`, `RECEIPT_URL`, `RECEIPT_UPLOAD` with OCR hint extraction).
6. Deterministic financial matching engine with integer-cent math and global anti-double-spend constraint.
7. White-label Hosted Checkout sessions with dynamic provider forms and open-redirect protection.
8. Outbound webhook registration, secret rotation, HMAC-SHA256 signing, delivery tracking, and retry.
9. Merchant analytics dashboard, ledger search, interactive developer sandbox, and super-admin console.

### 2.3 User Classes and Characteristics
| Role | Authentication Method | Privileges |
| :--- | :--- | :--- |
| **Platform Administrator (`ADMIN`)** | Bearer JWT | Platform-wide metrics, merchant list, merchant `ACTIVE`/`SUSPENDED` toggle, global `AuditLog` inspection. |
| **Merchant Owner (`MERCHANT_OWNER`)** | Bearer JWT | Full control of own merchant tenant: API keys, receiving accounts, provider configs, webhooks, checkout branding, transactions. |
| **Merchant Staff (`MERCHANT_STAFF`)** | Bearer JWT | Operational access to own merchant's payment requests, manual verification, and transaction ledger. |
| **Developer (`DEVELOPER`) / API Client** | Bearer JWT or `X-API-Key` (`ep_test_`/`ep_live_`) | Programmatic API access scoped strictly to owning `merchantId`; explicitly blocked from `/api/v1/admin/*`. |
| **Public Payer (Customer)** | Unauthenticated / Public Session ID (`ECS-...`) | Read-only sanitized `CheckoutSession` view, evidence submission (rate-limited), status polling, and session cancellation. |

### 2.4 Operating Environment
- **Backend:** Node.js (v18+/v20+ compatible), TypeScript 5.4, Express 4.19, Prisma Client 5.14.
- **Database:** PostgreSQL 16 (Docker image `postgres:16-alpine` on port `5432`).
- **Cache/Queue (Provisioned):** Redis 7 (`redis:7-alpine` on port `6379` in `docker-compose.yml`).
- **Frontend:** Modern ES2020+ web browsers running React 18 SPA bundled by Vite 5.

### 2.5 Design and Implementation Constraints
1. **Zero Phone / SMS-Forwarder Dependence:** No Android APK, SIM gateway, or device notification listener may be required for verification.
2. **Untrusted Client Evidence:** OCR outputs, uploaded screenshots, and raw SMS texts are strictly candidate inputs; they must never auto-approve a `VERIFIED` payment without bank-endpoint confirmation.
3. **Telecom Geo-Restriction:** Ethio Telecom (`TELEBIRR`) and Safaricom (`MPESA`) endpoints restrict access to Ethiopian IP ranges; non-Ethiopian deployments must treat HTTP `403`/`451` or geo-blocks as `REVIEW_REQUIRED` (`GEO_RESTRICTED`), never `VERIFIED`.
4. **Production Mock Prohibition:** `MOCK-` and `TEST-` references must be rejected with `MOCK_NOT_ALLOWED_IN_PRODUCTION` unless `isSandbox` is true or `NODE_ENV` is `test`/`development`.

---

## 3. External Interface Requirements

### 3.1 User Interfaces (`apps/web`)
| Route | Page Component | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `/welcome` | `LandingPage` | Public | Product overview and entry CTA |
| `/login` | `LoginPage` | Public | Email/password JWT login |
| `/register` | `RegisterPage` | Public | Merchant organization + owner onboarding |
| `/docs` | `DeveloperDocsPage` | Public / Auth | Interactive integration guide & snippets |
| `/pay/:sessionId`, `/checkout/:sessionId` | `CheckoutPage` | Public | Customer Hosted Checkout (`ProviderSelector`, `ProviderForm`, `VerificationStatusView`) |
| `/` | `OverviewPage` | Protected | KPI cards, 7-day Recharts volume trend, provider breakdown |
| `/payment-requests` | `PaymentRequestsPage` | Protected | Create, filter, inspect, and cancel payment requests |
| `/checkout` | `CheckoutManagementPage` | Protected | Configure branding (`brandColor`, logo, allowed providers/return URLs) & inspect sessions |
| `/verify-payment` | `VerifyPaymentPage` | Protected | Manual staff/merchant verification console |
| `/transactions` | `TransactionsPage` | Protected | Searchable verified transaction ledger |
| `/providers` | `ProvidersPage` | Protected | Enable/disable providers, set custom endpoints, manage receiving accounts |
| `/webhooks` | `WebhooksPage` | Protected | Register endpoints, copy/rotate secrets, test ping, view & retry deliveries |
| `/api-keys` | `ApiKeysPage` | Protected | Generate and revoke `SANDBOX` / `PRODUCTION` API keys |
| `/sandbox` | `SandboxPage` | Protected | Interactive `MOCK-` test verification workbench |
| `/admin` | `AdminPage` | `ADMIN` only | Platform overview, tenant suspension/activation, global audit logs |

### 3.2 Software & REST API Interfaces (`apps/api`)
Base URL: `/api/v1` (Interactive OpenAPI 3.0 docs served at `/api-docs`; health check at `/health`).

#### 3.2.1 Authentication (`/api/v1/auth`)
- `POST /auth/register` — Register merchant + owner (`MERCHANT_OWNER`), returns user, merchant, `accessToken`, `refreshToken`.
- `POST /auth/login` — Authenticate email/password, return JWT pair.
- `POST /auth/refresh` — Exchange valid refresh token for new JWT pair.
- `GET /auth/me` — Return authenticated user and merchant profile (`JWT` or `API_KEY`).

#### 3.2.2 Payment Requests (`/api/v1/payment-requests`)
- `POST /payment-requests` — Create payment expectation (`externalId`/`reference`, `amount`, `currency`, `description`, `customerReference`, `expiresAt`/`expires_in_hours`, `metadata`).
- `GET /payment-requests` — Paginated list scoped by `merchantId`.
- `GET /payment-requests/:id` — Retrieve single payment request with linked verifications.
- `POST /payment-requests/:id/cancel` — Cancel pending payment request (`CANCELLED`).

#### 3.2.3 Payment Verifications (`/api/v1/payment-verifications`, alias `/api/v1/payments`)
- `POST /payment-verifications` — Submit verification (`JSON` or `multipart/form-data` with field `receiptImage`, max 5 MB JPEG/PNG/WEBP).
- `GET /payment-verifications` — Paginated verification history (`page`, `limit`, `status`, `provider`).
- `GET /payment-verifications/:id` — Detailed verification record including `transaction` and `matches`.

#### 3.2.4 Hosted Checkout (`/api/v1/checkout`)
- `POST /checkout/sessions` *(Auth)* — Create `CheckoutSession` (`ECS-...`) for a `paymentRequestId`.
- `GET /checkout/sessions` *(Auth)* — List merchant's checkout sessions.
- `GET /checkout/config` *(Auth)* & `PUT /checkout/config` *(Auth)* — Manage branding, `allowedProviders`, and `allowedReturnUrls`.
- `GET /checkout/sessions/:id` *(Public)* — Sanitized customer DTO (lookup by `id` or `sessionToken`).
- `POST /checkout/sessions/:id/evidence` *(Public, `checkoutEvidenceLimiter`, `receiptUpload.single('receiptImage')`)* — Submit payment evidence.
- `GET /checkout/sessions/:id/status` *(Public)* — Poll live session status and `returnUrl`.
- `POST /checkout/sessions/:id/cancel` *(Public)* — Cancel active checkout session.

#### 3.2.5 Providers & Receiving Accounts (`/api/v1/providers`)
- `GET /providers` — List all 13 registered providers merged with merchant config.
- `GET /providers/:code` — Provider details.
- `PUT /providers/:code/config` — Update `isEnabled`, `customEndpoint`, `timeoutMs` (`1000..60000`).
- `GET /providers/receiving-accounts` — List merchant receiving accounts.
- `POST /providers/receiving-accounts` — Add receiving account (`providerCode`, `accountName`, `accountNumber`, `accountIdentifier`, `isDefault`).
- `DELETE /providers/receiving-accounts/:id` — Delete receiving account.

#### 3.2.6 Webhooks, API Keys, Analytics, Sandbox & Admin
- `/api/v1/webhooks`: `POST /`, `GET /`, `POST /endpoints`, `GET /endpoints`, `DELETE /:id`, `DELETE /endpoints/:id`, `POST /:id/test`, `POST /endpoints/:id/test`, `POST /endpoints/:id/rotate-secret`, `GET /deliveries`, `POST /deliveries/:id/retry`.
- `/api/v1/api-keys`: `POST /`, `GET /`, `DELETE /:id`.
- `/api/v1/dashboard` & `/api/v1/analytics`: `GET /overview`, `GET /transactions`.
- `/api/v1/sandbox`: `POST /test-verify`.
- `/api/v1/admin` *(`ADMIN` JWT only)*: `GET /merchants`, `POST /merchants/:id/status`, `GET /overview`, `GET /audit-logs`.

### 3.3 Communications & Webhook Protocol
- Outbound bank requests use HTTPS (`safeFetch`) with `User-Agent: EasyPay-PVaaS-Verification-Engine/1.0`, `redirect: 'error'`, default 10s–20s timeout, and 2 MB body cap.
- Outbound merchant webhooks use HTTP POST with `User-Agent: EasyPay-PVaaS-Webhook-Dispatcher/1.0`, 8s timeout, `redirect: 'error'`, and headers:
  - `X-EasyPay-Signature`: Hex HMAC-SHA256 of `${timestamp}.${payloadString}` using endpoint `secret`.
  - `X-EasyPay-Timestamp`: Unix epoch seconds.
  - `X-EasyPay-Event-Id`: `evt_<uuid>`.

---

## 4. Functional Requirements

### 4.1 Authentication, Multi-Tenancy & RBAC (FR-1)
- **FR-1.1 `[IMPLEMENTED]` Merchant Registration:** `POST /auth/register` shall validate inputs via Zod (password >= 8 chars, >= 1 uppercase, >= 1 digit), reject duplicate emails with HTTP `409`, hash passwords with bcrypt (`SALT_ROUNDS = 12`), and atomically create `Merchant`, `User` (`MERCHANT_OWNER`), and `MerchantMember` (`OWNER`).
- **FR-1.2 `[IMPLEMENTED]` Dual Auth Middleware:** `authenticate` shall accept either `x-api-key: ep_...` / `Authorization: Bearer ep_...` (hashed via SHA-256 and verified against non-revoked, non-expired `ApiKey`) or `Authorization: Bearer <jwt>` (verified via `JWT_ACCESS_SECRET` and checked against `merchant.accountStatus !== 'SUSPENDED'`).
- **FR-1.3 `[IMPLEMENTED]` API Key Admin Isolation:** `requireRole('ADMIN')` shall unconditionally reject `API_KEY` callers with HTTP `403`.
- **FR-1.4 `[IMPLEMENTED]` Tenant Data Isolation:** Every merchant query (`PaymentRequest`, `PaymentVerification`, `Transaction`, `WebhookEndpoint`, `ApiKey`, `CheckoutSession`, `MerchantReceivingAccount`) shall filter by `req.merchant.id`.
- **FR-1.5 `[IMPLEMENTED]` Decoupled Admin Authentication:** `AuthService.login()` and `authenticate` allow `User` records with `role === 'ADMIN'` to authenticate and access `/api/v1/admin/*` without requiring a `MerchantMember` association.

### 4.2 API Key & Provider Configuration Management (FR-2)
- **FR-2.1 `[IMPLEMENTED]` API Key Format & Storage:** Keys shall be generated as `ep_test_<48hex>` (`SANDBOX`) or `ep_live_<48hex>` (`PRODUCTION`), displaying the full secret once upon creation and storing only `keyPrefix` (first 12 chars) and SHA-256 `keyHash`.
- **FR-2.2 `[IMPLEMENTED]` Receiving Account Registry:** Merchants shall be able to register multiple `MerchantReceivingAccount` records per provider, normalized for phone/account comparisons.
- **FR-2.3 `[IMPLEMENTED]` Custom Provider Overrides:** Merchants shall be able to enable/disable providers and configure `customEndpoint` and `timeoutMs` (`1000`–`60000` ms) per provider.

### 4.3 Payment Request Lifecycle (FR-3)
- **FR-3.1 `[IMPLEMENTED]` Creation & Idempotent Reference:** `POST /payment-requests` shall require positive `amount`, `externalId` or `reference`, default `currency = 'ETB'`, enforce `@@unique([merchantId, reference])`, and initialize status to `PENDING`.
- **FR-3.2 `[IMPLEMENTED]` Expiration Enforcement:** Any verification or checkout attempt on a request where `now > expiresAt` shall transition the request to `EXPIRED` and return `PAYMENT_EXPIRED` (`400`).
- **FR-3.3 `[IMPLEMENTED]` Cancellation:** Merchants may cancel non-verified requests via `POST /payment-requests/:id/cancel`.

### 4.4 Evidence Ingestion & OCR Extraction (FR-4)
- **FR-4.1 `[IMPLEMENTED]` Supported Evidence Types:** The verification engine shall accept `TRANSACTION_REFERENCE`, `RECEIPT_URL`, and `RECEIPT_UPLOAD`.
- **FR-4.2 `[IMPLEMENTED]` Image Upload Constraints:** `receiptUpload` shall accept `image/jpeg`, `image/png`, and `image/webp` files up to `5 MB`.
- **FR-4.3 `[IMPLEMENTED]` Tesseract OCR Hint Extraction:** `OcrService.extractReceiptData()` shall run `tesseract.js` (`eng`) to extract `detectedProvider`, `candidateReferences` (`FT...`, `RA/DET/CHQ/DAB/DEL/ADQ/PK/DK...`, `Transaction Number`, 10-char codes), `extractedAmount` (correcting common OCR artifacts like `[0.00` -> `10.00`), `receiverName`, and `receiverPhone`.
- **FR-4.4 `[IMPLEMENTED]` Inconclusive OCR Escalation:** If OCR yields no candidate reference, or if the bank endpoint fails/is inconclusive when OCR extracted both reference and amount, the system shall mark the verification and request `REVIEW_REQUIRED` (never `VERIFIED`).
- **FR-4.5 `[ENHANCEMENT]` PDF Receipt Support:** If PDF upload is advertised in checkout documentation, integrate PDF-to-image rasterization prior to `OcrService` and update Multer MIME filter accordingly.

### 4.5 Provider Adapter Integration Layer (FR-5)
- **FR-5.1 `[IMPLEMENTED]` Adapter Interface & Registry:** All providers shall implement `PaymentProviderAdapter` (`providerCode`, `displayName`, `category`, `supportedMethods`, `isConfigured`, optional `isGeoRestricted`, `extractReferenceFromUrl?`, `verifyTransaction`) and register in `ProviderRegistry`.
- **FR-5.2 `[IMPLEMENTED]` Provider-Specific Behaviors:**
  - `CBE`: Extract `v2-...` (case-sensitive) or `FT...` tokens from `mbreciept.cbe.com.et`, `mbreceipt.cbe.com.et`, or `apps.cbe.com.et:100`; query `Mb.cbe.com.et/api/v1/transactions/public/transaction-detail/{ref}` with CBE client headers.
  - `CBEBIRR`: Extract `TID` and `PH` from `cbepay1.cbe.com.et/aureceipt?TID=...&PH=...`, or combine `transactionReference` with `extraFields.payerPhone` (normalizing `09...` to `2519...`) to query CBE Birr receipt details.
  - `BOA`: Concatenate reference with last 5 digits of merchant receiving account (`?id={ref}{last5}`) against `cs.bankofabyssinia.com/api/onlineSlip/getDetails`.
  - `DASHEN`: Fetch HTML slip from `receipt.dashensuperapp.com/receipt/{token}` (SuperApp) or `receipts.dashenbanksc.com/receipt/{ref}` (legacy `FT` references) and parse amount, currency, sender, receiver, account, and date.
  - `EBIRR`: Extract case-sensitive paths (including `/nib/{token}`) from `receipt.ebirr.com` and parse digital receipt amount and party fields.
  - `ZEMEN`: Extract share token/reference from `share.zemenbank.com` and parse receipt amount and party fields.
  - `TELEBIRR`: Parse bilingual Amharic/English HTML from `transactioninfo.ethiotelecom.et/receipt/{ref}`, support pasted Telebirr SMS extraction, and return `REVIEW_REQUIRED` (`GEO_RESTRICTED`) on HTTP `403`/`451`.
  - `BUNNA`: Return `NOT_CONFIGURED` (`isConfigured = false`) for non-mock queries.
  - `AWASH`, `WEGAGEN`, `SIINQEE`, `MPESA`: Registered and sandbox-testable; live querying currently partial/geo-restricted.
- **FR-5.3 `[ENHANCEMENT]` Full Live Parsing & Ecosystem Expansion:** Implement complete HTML/JSON field extraction (`amount`, `receiverAccount`, `receiverName`, `transactionDate`) in `AwashPaymentAdapter`, `WegagenPaymentAdapter`, and `SiinqeePaymentAdapter`; establish Ethiopian-IP egress routing for `TelebirrPaymentAdapter` and `MpesaPaymentAdapter`; add Playwright/PDF rendering for SPA/PDF bank slips (`ZamZam`, `Amhara`, `Abay`) and official API adapters for NBE-licensed gateways (`Chapa`, `SantimPay`, `ArifPay`).

### 4.6 Deterministic Matching & Anti-Double-Spend Rules (FR-6)
- **FR-6.1 `[IMPLEMENTED]` Integer-Cent Precision:** `MatchingRulesService.evaluate()` shall convert expected and actual amounts via `Math.round(amount * 100)`. Exact match or covered overpayment (`0 <= actualCents - expectedCents <= 50000`, i.e., up to 500 ETB) shall pass `amountMatched`.
- **FR-6.2 `[IMPLEMENTED]` Currency & Status Enforcement:** Transaction status must be `COMPLETED`, `SUCCESS`, or `SUCCESSFUL`, and currency must match `expectedCurrency` (case-insensitive, default `ETB`).
- **FR-6.3 `[IMPLEMENTED]` Receiving Account Verification:** Normalize `+251`/`251` 12-digit prefixes to `0`, strip whitespace/hyphens, and match against `MerchantReceivingAccount` by:
  1. Exact match (`EXACT`, confidence `1.0`),
  2. Masked suffix match with `>= 4` trailing digits (e.g., `1000****1234`, `MASKED_SUFFIX`, confidence `0.95`), or
  3. Case-insensitive beneficiary name substring match (`EXACT`).
  4. If provider returned no `receiverAccount` and no name match (`UNVERIFIABLE`), decision shall be `REVIEW_REQUIRED` (confidence `0.75`).
- **FR-6.4 `[IMPLEMENTED]` Transaction Freshness Window:** Transaction date (when supplied) shall fall within `[paymentRequest.createdAt - 24h, paymentRequest.expiresAt + 1h]`.
- **FR-6.5 `[IMPLEMENTED]` Global Deduplication:** Prior to approval and via PostgreSQL `@@unique([providerCode, normalizedReference])`, any reuse of an already-consumed reference across another payment request shall be rejected with `DUPLICATE_TRANSACTION` (`confidenceScore = 0`).
- **FR-6.6 `[IMPLEMENTED]` Idempotent Replay:** Resubmitting verification on an already-`VERIFIED` `PaymentRequest` shall return the existing verification record with `isIdempotentReplay: true`.
- **FR-6.7 `[IMPLEMENTED]` Manual Review Resolution Workflow:** Dedicated endpoints (`POST /payment-verifications/:id/approve` and `/reject`) and Dashboard UI allow staff to resolve `REVIEW_REQUIRED` records with `AuditLog` tracking and webhook dispatch.

### 4.7 Hosted Checkout System (FR-7)
- **FR-7.1 `[IMPLEMENTED]` Session Creation:** `POST /checkout/sessions` shall generate an unpredictable `ECS-<24hex>` ID and `cs_<48hex>` token, enforce `expiresAt = min(now + 60m, paymentRequest.expiresAt)`, and return `checkoutUrl`.
- **FR-7.2 `[IMPLEMENTED]` Open-Redirect Protection:** `CheckoutService.validateRedirectUrl()` shall reject `javascript:`, `data:`, `vbscript:`, and `file:` URIs, require `http:`/`https:` or `/`-prefixed relative paths, and enforce `CheckoutConfiguration.allowedReturnUrls` when configured.
- **FR-7.3 `[IMPLEMENTED]` Sanitized Public DTO:** `GET /checkout/sessions/:id` shall expose merchant branding, amount, provider configs, and active receiving accounts while never exposing API keys or webhook secrets.
- **FR-7.4 `[IMPLEMENTED]` Immutable Financial Terms:** Customer evidence submissions (`POST /checkout/sessions/:id/evidence`) shall not modify `amount`, `currency`, or `receivingAccounts`.

### 4.8 Webhooks, SDKs & Sandbox (FR-8)
- **FR-8.1 `[IMPLEMENTED]` Event Dispatching:** Upon verification completion, `WebhookService` shall asynchronously dispatch `payment.verified`, `payment.review_required`, or `payment.failed` payloads to all active subscribed `WebhookEndpoint` URLs for that merchant.
- **FR-8.2 `[IMPLEMENTED]` Delivery Logging & Manual Retry:** Every attempt shall create/update a `WebhookDelivery` row (`PENDING`, `SUCCESS`, `FAILED`, `statusCode`, `responseBody` capped at 1000 chars, `attemptCount`). Merchants may manually trigger `POST /webhooks/deliveries/:id/retry` and `POST /webhooks/endpoints/:id/rotate-secret`.
- **FR-8.3 `[ENHANCEMENT]` Automated Exponential Backoff Retry Worker:** Implement a background worker (backed by Redis/BullMQ or DB poller using `WebhookDelivery.nextRetryAt`) to automatically retry `FAILED` deliveries up to configurable max attempts.
- **FR-8.4 `[IMPLEMENTED]` Timing-Safe SDK Verification:** `packages/sdk/src/index.ts` `webhooks.verify()` uses `crypto.timingSafeEqual` and enforces 300s timestamp replay tolerance matching `apps/api/src/utils/crypto.ts`.

### 4.9 Analytics & Platform Administration (FR-9)
- **FR-9.1 `[IMPLEMENTED]` Merchant Analytics:** `GET /dashboard/overview` shall compute total/verified/pending/review/failed counts, total verified ETB volume, verification success rate, webhook delivery rate, 7-day daily volume series, and provider breakdown.
- **FR-9.2 `[IMPLEMENTED]` Platform Admin Governance:** `GET /admin/overview`, `GET /admin/merchants`, `POST /admin/merchants/:id/status`, and `GET /admin/audit-logs` shall enable super-admins to suspend/reactivate merchants and audit platform activity.

---

## 5. Data Requirements & Logical Schema

EasyPay persists state in PostgreSQL 16 via 17 Prisma models (`apps/api/prisma/schema.prisma`):

| Model | Primary Key & Key Constraints | Role |
| :--- | :--- | :--- |
| `User` | `id` (UUID), `email` (`@unique`) | Platform and merchant user credentials (`bcrypt` hash) and base role |
| `Merchant` | `id` (UUID), `businessEmail` (`@unique`) | Tenant root entity (`ACTIVE`/`SUSPENDED`) |
| `MerchantMember` | `@@unique([merchantId, userId])` | Links users to merchants with tenant role |
| `ApiKey` | `keyHash` (`@unique`), `@@index([merchantId])` | SHA-256 hashed API keys (`SANDBOX`/`PRODUCTION`) |
| `PaymentProvider` | `code` (`@unique`) | Catalog of the 13 supported Ethiopian providers |
| `ProviderConfiguration` | `@@unique([merchantId, providerCode])` | Per-tenant provider toggles, custom endpoints, and timeouts |
| `MerchantReceivingAccount` | `@@index([merchantId, providerCode])` | Merchant bank account numbers and telebirr tills/shortcodes |
| `PaymentRequest` | `@@unique([merchantId, reference])`, `Decimal(12,2)` | Expected payment orders with status & expiry |
| `PaymentVerification` | `@@index([merchantId, status])`, `@@index([paymentRequestId])` | Individual verification attempts, evidence, rule JSON, raw response |
| `Transaction` | `@@unique([providerCode, normalizedReference])`, `Decimal(12,2)` | Canonical verified bank transactions; enforces global anti-double-spend |
| `TransactionMatch` | `@@index([verificationId])`, `@@index([transactionId])` | Auditable rule-by-rule evaluation and `confidenceScore` |
| `WebhookEndpoint` | `@@index([merchantId])` | Registered merchant callback URLs, secrets, and subscribed events |
| `WebhookDelivery` | `@@index([merchantId])`, `@@index([webhookEndpointId])` | Delivery attempts, HTTP statuses, errors, and retry counters |
| `Subscription` | `@@index([merchantId])` | Merchant plan tier (`FREE`, `STARTER`, `PRO`, `ENTERPRISE`) |
| `AuditLog` | `@@index([merchantId])`, `@@index([userId])` | Security and verification event trail |
| `CheckoutSession` | `id` (`ECS-...`), `sessionToken` (`@unique`) | Customer-facing hosted checkout state machine |
| `CheckoutConfiguration` | `merchantId` (`@unique`) | White-label checkout theme (`#5547E8` default), logo, allowed providers & return URLs |

---

## 6. Non-Functional Requirements

### 6.1 Security Requirements (NFR-SEC)
- **NFR-SEC-1 `[IMPLEMENTED]` SSRF Prevention:** `safeFetch()` shall restrict outbound receipt requests to `ALLOWED_RECEIPT_DOMAINS` (`.cbe.com.et` including `cbepay1.cbe.com.et`, `.bankofabyssinia.com`, `.dashenbanksc.com`, `.dashensuperapp.com`, `.awashbank.com`, `.ethiotelecom.et`, `.safaricom.et`, `.ebirr.com`, `.zemenbank.com`, `.nibbank.com.et`, `.zamzambank.com.et`, `.wegagenbanksc.com.et`, `.siinqeebank.com`, `.bunnabanksc.com`), reject private/loopback/link-local IP patterns (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00:`, `fe80:`), block HTTP redirects (`redirect: 'error'`), and cap response size at `2 MB`.
- **NFR-SEC-2 `[ENHANCEMENT]` DNS-Rebinding & Webhook SSRF Guard:** Resolve target hostnames via `dns.lookup` prior to connection to block private IPs returned by malicious DNS records, and apply equivalent runtime SSRF checks to `WebhookService` outbound requests.
- **NFR-SEC-3 `[IMPLEMENTED]` Webhook Cryptography:** Webhook verification in `crypto.ts` shall enforce `300`-second timestamp tolerance and `crypto.timingSafeEqual`. Webhook endpoint registration in `NODE_ENV === 'production'` shall reject non-HTTPS URLs and private/localhost hosts.
- **NFR-SEC-4 `[IMPLEMENTED]` Rate Limiting & Payload Caps:** Express JSON/URL-encoded bodies shall be capped at `500 kb`; general API traffic shall be throttled (`generalRateLimiter`: default 200 req / 15 min); public checkout evidence submission shall be throttled (`checkoutEvidenceLimiter`: 30 req / 10 min).
- **NFR-SEC-5 `[IMPLEMENTED]` HTTP Hardening:** `helmet` middleware shall be enabled, and production CORS shall enforce `ALLOWED_ORIGINS`.

### 6.2 Performance & Scalability (NFR-PERF)
- **NFR-PERF-1:** Outbound provider verification requests shall enforce configurable timeouts (default `10000 ms`–`20000 ms`) so stalled bank portals never exhaust Node.js connections.
- **NFR-PERF-2:** Outbound webhook dispatch shall enforce an `8000 ms` abort timeout (`6000 ms` for test pings) and execute asynchronously relative to the HTTP verification response.
- **NFR-PERF-3 `[ENHANCEMENT]`:** Introduce Redis-backed rate-limiting store and background job queues (leveraging the provisioned `redis:7-alpine` service) before horizontal multi-instance scaling.

### 6.3 Reliability & Maintainability (NFR-REL / NFR-MNT)
- **NFR-REL-1:** Transient bank errors or timeouts must deterministically degrade to `FAILED` (`PROVIDER_TIMEOUT`/`PROVIDER_UNAVAILABLE`) or `REVIEW_REQUIRED` (`GEO_RESTRICTED`, OCR inconclusive) without leaving partial `Transaction` rows.
- **NFR-MNT-1:** Adding a new Ethiopian bank requires only creating a new `PaymentProviderAdapter` implementation, registering it in `ProviderRegistry`, adding its receipt domain to `ALLOWED_RECEIPT_DOMAINS`, and seeding `SUPPORTED_PROVIDERS`.

---

## 7. Verification & Acceptance Traceability Matrix

| Test Suite (`apps/api/src/tests/`) | Covered Requirements | Verified Test Count |
| :--- | :--- | :--- |
| `ssrf-security.test.ts` | NFR-SEC-1 (allowlist domains incl. CBE Birr/Dashen SuperApp/eBirr/Zemen, private IPs, metadata IP) | Included in 53 passing tests |
| `crypto-webhook.test.ts` | FR-8, NFR-SEC-3 (API key/webhook secret generation, HMAC-SHA256, replay tolerance) | Included in 53 passing tests |
| `matching-rules.test.ts` | FR-6 (cents precision, covered overpayment, receiver suffix/name, freshness, deduplication) | Included in 53 passing tests |
| `ocr-extraction.test.ts` | FR-4 (provider detection incl. CBE Birr, FT/DTS/Telebirr/10-char ref extraction, amount parsing) | Included in 53 passing tests |
| `provider-adapters.test.ts` | FR-5 (CBE/CBE Birr/BOA/Dashen SuperApp/eBirr/Zemen/Telebirr URL parsing, mocks, Bunna `NOT_CONFIGURED`) | Included in 53 passing tests |
| `hosted-checkout.test.ts` | FR-7 (session lifecycle, open-redirect defense, sanitized DTO, immutable terms) | Included in 53 passing tests |

**Verification Command:** `npm --prefix apps/api test` — **6 suites passed, 53 tests passed, 0 failures**.
