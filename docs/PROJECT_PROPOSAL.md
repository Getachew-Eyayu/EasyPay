# Project Proposal: EasyPay — Payment Verification as a Service (PVaaS)

**Document Version:** 1.0  
**Date:** December 1, 2026  
**Project Name:** EasyPay PVaaS (Payment Verification as a Service)  
**Target Market:** Ethiopia (Universities, Enterprises, E-Commerce, Airlines, Utilities, Government Agencies)  
**Repository / Workspace:** `easypay-monorepo` (`apps/api`, `apps/web`, `apps/ecommerce`, `packages/shared`, `packages/sdk`)

---

## 1. Executive Summary

Across Ethiopia's rapidly digitizing economy, organizations collect millions of transactions daily via bank transfers and mobile wallets—principally **Commercial Bank of Ethiopia (CBE)**, **CBE Birr**, **Telebirr**, **Bank of Abyssinia (BOA)**, **Dashen Bank**, **eBirr / Coopay-Ebirr**, **Zemen Bank**, **Awash Bank**, **Wegagen Bank**, **Siinqee Bank**, **Safaricom M-Pesa Ethiopia**, and **Bunna Bank**. Despite high digital payment adoption, most institutions still rely on brittle, manual, or insecure verification workflows: asking customers to upload screenshots, manually checking SMS notifications on a dedicated company mobile phone, or deploying fragile Android SMS-forwarding APKs that fail on battery drain, OS background limits, or SIM dropouts.

**EasyPay** solves this systemic bottleneck by providing a centralized, multi-tenant **Payment Verification as a Service (PVaaS)** platform. EasyPay operates **100% independently of merchant mobile phones and SMS-forwarding apps**. Instead, it verifies customer payments directly against Ethiopian banking and mobile-money digital receipt endpoints using transaction references, shareable receipt links, or OCR-extracted receipt hints, enforces deterministic integer-cent financial matching and global anti-double-spend deduplication, and notifies merchant backends in real time via **HMAC-SHA256 signed webhooks** and a drop-in **Hosted Checkout** experience.

---

## 2. Problem Statement

Ethiopian organizations accepting direct bank and mobile-money transfers currently face five critical operational and security challenges:

1. **Manual Reconciliation Bottlenecks:** Finance teams and registrars manually inspect thousands of payment screenshots or paper slips during peak periods (e.g., university semester registration, utility billing deadlines, ticket sales), causing multi-day delays and high labor costs.
2. **Fraud & Screenshot Forgery:** Edited screenshots, reused transaction IDs, and fabricated SMS confirmation texts are trivial to produce, exposing merchants to revenue leakage when visual evidence is treated as proof of payment.
3. **Brittle SMS-Forwarder Dependencies:** Legacy automation tools rely on Android phones running background SMS-listener apps, introducing single points of failure (dead batteries, locked screens, Android Doze restrictions, telecom delays, and security risks from exposing merchant banking devices).
4. **Fragmented Provider Interfaces:** Every Ethiopian bank and wallet exposes different receipt formats, query parameters, URL patterns, and network constraints (e.g., CBE's `v2-` receipt API vs. BOA's reference+account-suffix JSON endpoint vs. Dashen/Telebirr HTML receipts vs. Ethio Telecom geo-restrictions).
5. **Lack of Developer Infrastructure:** Smaller merchants, SaaS platforms, and institutions lack standardized APIs, hosted checkout pages, sandbox testing tools, and cryptographically signed webhook pipelines to automate order fulfillment safely.

---

## 3. Proposed Solution

EasyPay establishes a unified verification middleware and hosted checkout platform purpose-built for the Ethiopian financial ecosystem:

- **Direct Bank Endpoint Verification:** Modular provider adapters query bank and mobile-wallet digital receipt endpoints directly over HTTPS, guarded by strict **Server-Side Request Forgery (SSRF)** domain allowlists and private-network IP blocks.
- **Untrusted Evidence Principle (Zero-Trust Receipt Handling):** Uploaded receipt images (processed via **Tesseract.js** WASM OCR) and customer-pasted SMS texts are treated strictly as *candidate parameter hints*, never as proof of payment. A payment transitions to `VERIFIED` only after bank-ledger confirmation and deterministic rule evaluation—or is routed to `REVIEW_REQUIRED` when a provider endpoint is unavailable or geo-restricted.
- **Deterministic Matching & Anti-Double-Spend Engine:**
  - Exact integer-cent amount comparison (`Math.round(amount * 100)`) with configurable covered-overpayment tolerance (up to 500 ETB) and currency enforcement (`ETB`).
  - Receiver account validation supporting exact account/phone normalization (`+251`/`251` to `0`), masked suffix matching (`****1234`), and beneficiary name matching.
  - Global uniqueness constraint (`(providerCode, normalizedReference)`) in PostgreSQL preventing replay and double-spending of a single bank transaction across requests or merchants.
- **Hosted Checkout & Multi-Language Integration:** Organizations can integrate in minutes via a hosted checkout flow (`/pay/:sessionId`), REST APIs with OpenAPI/Swagger documentation (`/api-docs`), official Node.js/TypeScript (`@easypay/sdk`) and Python (`easypay.py`) SDKs, or a 1-line HTML button script (`easypay-button.js`).
- **Multi-Tenant Merchant Portal & Platform Administration:** A React + Vite web dashboard provides real-time analytics, payment request management, manual verification console, provider & receiving-account setup, API key lifecycle (`ep_test_` / `ep_live_`), webhook management with delivery logs and retries, a developer sandbox, and super-admin platform governance.

---

## 4. Project Objectives

| Objective ID | Objective | Measurable Success Target |
| :--- | :--- | :--- |
| **OBJ-1** | Eliminate merchant phone and SMS-forwarder dependencies | 100% server-side verification via direct provider endpoints and hosted/API evidence submission |
| **OBJ-2** | Prevent double-spending and screenshot fraud | Zero duplicate transaction redemptions enforced at DB constraint level; zero auto-approvals from unverified OCR |
| **OBJ-3** | Unify fragmented Ethiopian payment channels | Support 12 major Ethiopian providers (`CBE`, `CBEBIRR`, `BOA`, `DASHEN`, `AWASH`, `TELEBIRR`, `MPESA`, `EBIRR`, `ZEMEN`, `WEGAGEN`, `SIINQEE`, `BUNNA`) under one normalized adapter interface |
| **OBJ-4** | Accelerate institutional & merchant onboarding | End-to-end Hosted Checkout + HMAC-SHA256 webhook integration achievable in under 15 minutes using SDKs |
| **OBJ-5** | Ensure auditability and multi-tenant isolation | Strict `merchantId` scoping on all queries, immutable `AuditLog` trails, and `TransactionMatch` confidence scoring |

---

## 5. Scope of Work

### 5.1 In-Scope Deliverables (Current Baseline & Production Hardening)
1. **Core PVaaS Backend Engine (`apps/api`):** Express + TypeScript + Prisma + PostgreSQL REST API covering authentication, multi-tenancy, payment requests, verification engine, OCR pipeline, matching rules, hosted checkout sessions, webhooks, API keys, analytics, sandbox, and platform admin.
2. **Provider Adapter Suite:** Standardized adapters for CBE, CBE Birr, BOA, Dashen (SuperApp & legacy), Awash, Telebirr, Safaricom M-Pesa, eBirr / Coopay-Ebirr, Zemen Bank, Wegagen, Siinqee, and Bunna (with explicit `GEO_RESTRICTED` and `NOT_CONFIGURED` status transparency).
3. **Merchant & Admin Web Portal (`apps/web`):** React 18 + Tailwind CSS dashboard and customer-facing Hosted Checkout UI.
4. **Developer Ecosystem (`packages/sdk`, `packages/shared`, `apps/ecommerce`):** Shared type contracts, TypeScript & Python SDKs, Swagger docs (`/api-docs`), and the "Sheger Market" reference e-commerce integration.
5. **Security & Verification Test Suite:** Automated Jest test suites covering SSRF protection, HMAC webhook cryptography, OCR extraction, matching rules, provider adapters, and hosted checkout security.

### 5.2 Out-of-Scope (Current Phase)
- Direct fund custody, settlement, or payment initiation (EasyPay is a *verification and orchestration* layer, not a licensed deposit-taking PSP).
- Automated bank-portal scraping requiring customer banking credentials (EasyPay never asks for or stores payer PINs/passwords).
- Native mobile applications for iOS/Android (mobile experience is delivered via responsive Hosted Checkout web views).

---

## 6. Target Stakeholders & Use Cases

| Stakeholder Segment | Primary Pain Point | EasyPay Value Proposition |
| :--- | :--- | :--- |
| **Universities & Colleges** (e.g., Addis Ababa University) | Thousands of tuition/registration receipts checked manually per semester | Automated student fee verification, instant portal clearance, zero registrar bottlenecks |
| **E-Commerce & Retail** (e.g., Sheger Market) | Cart abandonment & manual bank-slip confirmation delays order dispatch | Branded Hosted Checkout + instant `payment.verified` webhook for automated fulfillment |
| **Airlines, Ticketing & Events** | High-concurrency bookings requiring fast expiry and anti-replay protection | Configurable `expiresAt` windows, global reference deduplication, and real-time status APIs |
| **Utilities, SaaS & Government Agencies** | Fragmented bank channels and audit compliance requirements | Single API across 9 Ethiopian providers with full `AuditLog` and `TransactionMatch` trails |

---

## 7. Technical Architecture & Stack Summary

- **Backend Runtime:** Node.js, Express.js (`4.19`), TypeScript (`5.4`), Zod (`3.23`), Helmet, `express-rate-limit`, Multer, Swagger/OpenAPI 3.0.
- **Data & Persistence:** PostgreSQL 16 via Prisma ORM (`5.14`), 17 relational models; Redis 7 provisioned in Docker Compose for future distributed caching, rate-limiting, and background webhook/verification queues.
- **OCR Engine:** Tesseract.js (`7.0`, pure JS/WASM with `eng.traineddata`).
- **Frontend & Checkout:** React 18, Vite 5, Tailwind CSS 3, React Router 6, TanStack Query 5, Recharts 3, Lucide Icons.
- **Security Primitives:** JWT (15m access / 7d refresh), bcrypt (12 rounds), SHA-256 hashed API keys (`ep_test_` / `ep_live_`), HMAC-SHA256 webhook signatures with 300s replay protection and `crypto.timingSafeEqual`, SSRF domain allowlist & private-IP blocklist (`safeFetch`).

---

## 8. Implementation Roadmap & Current Readiness

Based on a technical audit of the existing codebase:

| Phase | Focus Area | Current Status & Key Activities |
| :--- | :--- | :--- |
| **Phase 1: Core Engine & MVP** | Multi-tenant schema, JWT/API Key auth, 12-provider registry (CBE, CBE Birr, BOA, Dashen SuperApp/legacy, Telebirr, eBirr, Zemen, etc.), Matching Rules, OCR, Hosted Checkout, Webhooks, Dashboard, SDKs, Sheger Market Demo | **Implemented & Verified** (6 Jest test suites passing) |
| **Phase 2: Provider Hardening & Infrastructure** | Complete deep receipt parsing for Awash, Wegagen, and Siinqee; add Playwright/PDF rendering for SPA-protected portals and ZamZam/Amhara/Abay banks; deploy Ethiopian-IP egress proxy/nodes for geo-restricted Telebirr & M-Pesa; finalize Bunna institutional integration; add automated Redis/BullMQ webhook retry worker | **Recommended Next Milestone** |
| **Phase 3: Production Security & Compliance** | Add DNS-resolution SSRF check (anti-DNS-rebinding); enforce timing-safe signature checks in SDKs; add PDF receipt rasterization (`pdf` upload alignment); configure production TLS, secrets rotation, and observability | **Pre-Production Gate** |

---

## 9. Risk Assessment & Mitigation

| Risk | Likelihood | Impact | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Bank Receipt Endpoint Format Changes** | High | Medium | Isolated per-provider adapters (`PaymentProviderAdapter`); graceful fallback to `REVIEW_REQUIRED` rather than false verification |
| **Telecom Geo-Restriction (Telebirr / M-Pesa)** | High | High | Deploy verification worker/egress proxy within Ethiopian AS24757/Safaricom networks; surface `isGeoRestricted` & `REVIEW_REQUIRED` transparently |
| **Webhook Delivery Failure at Merchant Server** | Medium | Medium | Record all attempts in `WebhookDelivery`; implement automated exponential backoff retries using `nextRetryAt` + manual retry endpoint |
| **Brute-Force Reference Guessing** | Medium | High | Strict IP rate limiting (`checkoutEvidenceLimiter`: 30 req / 10 min), high-entropy session tokens (`ECS-...`, `cs_...`), and receiver account verification |
| **SSRF / Open Redirect Attacks** | Low | Critical | Mandatory `safeFetch` domain allowlist + redirect blocking (`redirect: 'error'`); merchant `allowedReturnUrls` whitelist validation |

---

## 10. Conclusion

EasyPay delivers a production-oriented architectural foundation for Ethiopian Payment Verification as a Service. With its core multi-tenant backend, deterministic financial matching engine, SSRF-guarded provider adapters, OCR hint extraction, branded Hosted Checkout, developer SDKs, and 44 passing automated tests already built, completing Phase 2 provider parsing/geo-proxy deployment and Phase 3 production hardening will position EasyPay as a reliable payment-verification backbone for Ethiopian enterprises and institutions.
