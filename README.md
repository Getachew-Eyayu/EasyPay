# EasyPay - Payment Verification as a Service (PVaaS)

EasyPay is a centralized, multi-tenant **Payment Verification as a Service** platform engineered for Ethiopian financial institutions, enterprises, universities, airlines, and e-commerce platforms.

EasyPay operates **without dependence on merchant phones, Android SMS-forwarding apps, or background notification readers**. Instead, it verifies payments directly against banking and payment provider receipt endpoints using transaction references, digital receipt links, or uploaded customer receipts with OCR reference extraction.

---

## 🌟 Core Principles & Architectural Decisions

1. **No Phone / SMS Forwarder Dependence**:
   - Zero Android APKs, zero Flutter daemons, zero SMS gateway maintenance, and zero battery/network points of failure.
2. **Direct Bank Endpoint Queries**:
   - Integrates with public digital receipt endpoints across Ethiopian commercial banks and mobile wallets.
3. **Receipt Authenticity & Verification Enforcement**:
   - Uploaded screenshots, SMS snippets, or OCR outputs are strictly treated as *transaction hints*, never as proof of payment.
   - Payments are marked `VERIFIED` only when the provider's receipt endpoint confirms the transaction details and all matching rules pass.
4. **Exact Precision Matching**:
   - Multi-tenant tenant isolation (`merchantId`).
   - Cents-based integer comparison avoiding floating-point rounding errors.
   - Global database deduplication constraint (`providerCode + normalizedReference`) to prevent double-spending.
5. **SSRF-Protected Safe Fetching**:
   - Strict domain allowlist for Ethiopian banking networks, blocking private subnets, loopbacks, and cloud metadata IPs (`169.254.169.254`).

---

## 🏛 Supported Ethiopian Providers

| Provider | Code | Verification Method | Receipt Endpoint / Identifier |
| :--- | :--- | :--- | :--- |
| **Commercial Bank of Ethiopia** | `CBE` | `REFERENCE` / `RECEIPT_URL` | Digital Receipt (`mbreciept.cbe.com.et`), Legacy Portal (`apps.cbe.com.et:100`), API (`Mb.cbe.com.et`) |
| **Bank of Abyssinia** | `BOA` | `REFERENCE` / `RECEIPT_URL` | Online Slip API (`cs.bankofabyssinia.com`) using Reference + Receiving Account suffix |
| **Dashen Bank** | `DASHEN` | `REFERENCE` / `RECEIPT_URL` | Web receipt scraper (`receipts.dashenbanksc.com`) |
| **Awash Bank** | `AWASH` | `REFERENCE` / `RECEIPT_URL` | Digital slip service (`awashpay.awashbank.com:8225`) |
| **Ethio Telecom (Telebirr)** | `TELEBIRR` | `REFERENCE` / `RECEIPT_URL` | `transactioninfo.ethiotelecom.et` (Geo-restricted to Ethiopian telecom IPs) |
| **Safaricom M-Pesa Ethiopia** | `MPESA` | `REFERENCE` | Safaricom Ethiopia M-Pesa receipt verification |
| **Wegagen Bank** | `WEGAGEN` | `REFERENCE` / `RECEIPT_URL` | Wegagen digital portal |
| **Siinqee Bank** | `SIINQEE` | `REFERENCE` | Siinqee Bank online receipt generation |
| **Bunna Bank** | `BUNNA` | `REFERENCE` | Transparently designated `NOT_CONFIGURED` per specification |

---

## 🛠 Technology Stack

### Frontend Dashboard
- **React 18** & **TypeScript** with **Vite**
- **Tailwind CSS** with **shadcn/ui** design patterns
- **React Router 6** & **TanStack Query**
- **Recharts** for volume, conversion, and provider metrics
- **Lucide Icons**
- Theme palette: Primary `#5547E8`, Dark `#171717`, Canvas `#F8F9FC`

### Backend API & Verification Engine
- **Node.js** & **Express.js** with **TypeScript**
- **Prisma ORM 5.22** with **PostgreSQL 16**
- **Tesseract.js** (pure JS/WASM OCR for receipt reference extraction)
- **Zod** schema validation for all endpoints
- **JWT** (access & refresh tokens) + **API Keys** (`ep_test_...`, `ep_live_...`)
- **HMAC-SHA256** Webhook signing with replay protection timestamp headers
- **Swagger / OpenAPI 3.0** interactive documentation at `/api-docs`

---

## 📂 Repository Structure

```
easypay/
├── apps/
│   ├── api/                    # Node.js + Express + Prisma PVaaS backend
│   │   ├── prisma/             # Multi-tenant PostgreSQL schema & seed script
│   │   └── src/
│   │       ├── controllers/    # Payment request, verification, provider, sandbox
│   │       ├── integrations/   # Provider adapters (CBE, BOA, Dashen, Telebirr, etc.)
│   │       ├── middleware/     # Auth, API key, error handler
│   │       ├── routes/         # Unified API router
│   │       ├── services/       # Verification engine, OCR, matching rules, webhooks
│   │       ├── tests/          # 5 Jest test suites (100% passing)
│   │       └── utils/          # Crypto, Prisma client, Multer upload
│   └── web/                    # Vite + React + Tailwind merchant dashboard
│       └── src/
│           ├── layouts/        # Sidebar navigation & header
│           ├── pages/          # Verification, ledger, providers, sandbox, analytics
│           └── services/       # Typed API client
├── packages/
│   └── shared/                 # Shared TypeScript interfaces, enums, & error codes
├── docs/
│   ├── ARCHITECTURE.md         # Full PVaaS system architecture specification
│   ├── DEVELOPER_API.md        # REST API reference, cURL snippets, & webhooks
│   └── PROVIDER_INTEGRATION_GUIDE.md # Bank receipt adapter integration guide
├── docker-compose.yml          # PostgreSQL & Redis container spec
└── README.md
```

---

## 🚀 Quick Start Guide

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `apps/api/.env`:
```bash
cp .env.example apps/api/.env
```
Set your PostgreSQL credentials in `apps/api/.env`:
```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/easypay?schema=public"
JWT_SECRET="easypay_jwt_secret_dev_32_characters_minimum"
PORT=4000
```

### 3. Generate Prisma Client & Run Migrations
```bash
npm --prefix apps/api run prisma:generate
npx --prefix apps/api prisma migrate dev --name init_pvaas
npm --prefix apps/api run seed
```

### 4. Run Automated Test Suite
```bash
npm --prefix apps/api test
```
All 5 test suites (28 tests) covering provider adapters, matching rules, OCR parsing, SSRF security, and cryptographic signatures will execute.

### 5. Build for Production
```bash
# Build backend distribution bundle (apps/api/dist)
npm --prefix apps/api run build

# Build frontend production bundle (apps/web/dist)
npm --prefix apps/web run build
```

### 6. Start Development Servers
```bash
# Start backend API (Port 4000)
npm --prefix apps/api run dev

# Start frontend Web Dashboard (Port 5173)
npm --prefix apps/web run dev
```

- **Merchant Dashboard**: [http://localhost:5173](http://localhost:5173)
- **REST API Backend**: [http://localhost:4000](http://localhost:4000)
- **Interactive Swagger Docs**: [http://localhost:4000/api-docs](http://localhost:4000/api-docs)

---

## 🔐 Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Merchant Admin (Addis Ababa University)** | `admin@aau.edu.et` | `Password123!` |
| **Demo Sandbox API Key** | `ep_test_8a7d6e5c4b3a2190fedcba98` | Header: `X-API-Key` |

---

## 🔄 6-Step Payment Verification Workflow

```
1. Organization creates Payment Request (POST /api/v1/payment-requests)
   ├── EasyPay returns paymentRequestId (e.g. EP-100293)
2. Customer pays via CBE, Telebirr, BOA, or other Ethiopian provider
3. Customer submits evidence (Ref #, Share Link, or Uploaded Screenshot)
4. Organization forwards evidence to EasyPay (POST /api/v1/payment-verifications)
5. EasyPay Verification Engine:
   ├── Resolves Bank Adapter
   ├── Queries Bank Receipt Endpoint (SSRF-protected)
   ├── Runs Matching Rules (Amount, Receiver Account, Freshness, Deduplication)
   └── Updates Status: VERIFIED | UNVERIFIED | REVIEW_REQUIRED
6. EasyPay delivers HMAC-SHA256 signed Webhook to Organization system
```
