# EasyPay Hosted Checkout System Specification & Integration Guide

## 1. Overview & Objective

EasyPay Hosted Checkout is a core architectural feature of the EasyPay Payment Verification as a Service (PVaaS) platform. It enables organizations (such as universities, airlines, government agencies, utilities, and merchants) to integrate online payments into their web and mobile applications without needing to construct their own evidence-collection interface.

EasyPay provides a secure, responsive, mobile-optimized checkout interface where customers select their payment provider, receive real-time payment instructions, submit verification evidence, and get verified directly against Ethiopian banking endpoints.

```
+-----------------------------+
| ORGANIZATION'S WEBSITE/APP  |
| (e.g. AAU Student Portal)   |
+--------------+--------------+
               | 1. Create Payment Request & Session
               v
+-----------------------------+
|    EASYPAY CHECKOUT API     |
| (POST /checkout/sessions)   |
+--------------+--------------+
               | 2. Returns unique checkout URL
               v
+-----------------------------+
|   EASYPAY HOSTED CHECKOUT   |
| (https://checkout.easypay.et|
|        /pay/ECS-100293)     |
+--------------+--------------+
               | 3. Customer selects CBE / BOA / Telebirr
               | 4. Customer submits evidence
               v
+-----------------------------+
| EASYPAY VERIFICATION ENGINE |
| (Matching Rules & Adapters) |
+--------------+--------------+
               | 5. Direct query to Bank Slip Endpoint
               v
+-----------------------------+
|   ETHIOPIAN BANK LEDGER     |
| (CBE, BOA, Dashen, Telebirr)|
+--------------+--------------+
               | 6. Authenticated HMAC-SHA256 Webhook
               v
+-----------------------------+
|    ORGANIZATION BACKEND     |
| (Course Registration Final) |
+-----------------------------+
```

---

## 2. Customer Payment Workflow (University Registration Example)

Consider a university integrating EasyPay:
1. **Course Selection**: A student selects a course with a tuition fee of 2,000 ETB.
2. **Pay Button Clicked**: The student clicks "Pay with EasyPay".
3. **Session Creation**: The university backend initiates a payment request and calls:
   `POST /api/v1/checkout/sessions`
4. **Unique Checkout URL**: EasyPay returns an unpredictable session ID and URL:
   `https://checkout.easypay.et/pay/ECS-100293`
5. **Customer Redirection**: The student's browser is directed to the hosted checkout page.
6. **Provider Selection**: The student chooses their payment method (e.g., Commercial Bank of Ethiopia, Bank of Abyssinia, Telebirr, Dashen Bank, Awash Bank, M-Pesa).
7. **Dynamic Instructions**: EasyPay displays the university's registered receiving account or Telebirr till code, with step-by-step transfer instructions and 1-click account copying.
8. **Payment Execution**: The student performs the transfer in their banking app or via USSD.
9. **Evidence Submission**: The student enters their transaction reference (e.g. `FT...`), pastes the digital receipt share link, or uploads a receipt screenshot.
10. **Automated Verification**: EasyPay queries the bank's digital receipt endpoint, matches the amount, receiving account, and freshness, and checks against duplicate reuse.
11. **Verification Result**: The page displays the real-time progress, then presents the verified confirmation screen.
12. **Signed Webhook**: EasyPay dispatches an authenticated, HMAC-SHA256 signed webhook to the university backend.
13. **Return Redirection**: The student is automatically redirected to the university's configured return URL.

---

## 3. Dynamic Provider-Specific Form System

Providers require distinct evidence formats. EasyPay uses a reusable provider configuration system rather than a single hardcoded form:

| Provider | Category | Supported Evidence Methods | Form Fields & Requirements |
| :--- | :--- | :--- | :--- |
| **Commercial Bank of Ethiopia (CBE)** | Bank | `REFERENCE`, `RECEIPT_URL`, `RECEIPT_UPLOAD` | FT reference or CBE Birr reference; optional receipt share link (`mbreciept.cbe.com.et`). |
| **Bank of Abyssinia (BOA)** | Bank | `REFERENCE`, `RECEIPT_URL`, `RECEIPT_UPLOAD` | Transaction reference; checks receiving account suffix. |
| **Dashen Bank (Amole)** | Bank | `REFERENCE`, `RECEIPT_URL`, `RECEIPT_UPLOAD` | FT reference number or digital receipt URL (`receipts.dashenbanksc.com`). |
| **Awash Bank** | Bank | `REFERENCE`, `RECEIPT_URL`, `RECEIPT_UPLOAD` | 10-12 digit transaction identifier. |
| **Telebirr (Ethio Telecom)** | Mobile Money | `REFERENCE`, `RECEIPT_URL`, `RECEIPT_UPLOAD` | Telebirr transaction number sent via SMS. |
| **Safaricom M-Pesa Ethiopia** | Mobile Money | `REFERENCE`, `RECEIPT_UPLOAD` | 10-character alphanumeric transaction receipt code (e.g. `QKH71...`). |
| **Wegagen Bank** | Bank | `REFERENCE`, `RECEIPT_URL`, `RECEIPT_UPLOAD` | Wegagen digital slip reference. |
| **Siinqee Bank** | Bank | `REFERENCE`, `RECEIPT_UPLOAD` | Siinqee transaction reference. |

---

## 4. API Reference

### 4.1 Create Checkout Session
`POST /api/v1/checkout/sessions`
- **Authentication**: `x-api-key: ep_live_...` or Bearer JWT
- **Request Body**:
```json
{
  "paymentRequestId": "EP-100293",
  "returnUrl": "https://university.edu.et/payment/result",
  "cancelUrl": "https://university.edu.et/payment/cancel"
}
```
- **Response**:
```json
{
  "success": true,
  "checkoutSessionId": "ECS-100293",
  "sessionToken": "cs_0a8f9c1b2d3e4f5a6b7c8d9e",
  "checkoutUrl": "http://localhost:5173/pay/ECS-100293",
  "status": "AWAITING_PAYMENT",
  "expiresAt": "2026-11-26T21:00:00.000Z"
}
```

### 4.2 Retrieve Checkout Session
`GET /api/v1/checkout/sessions/:id`
- **Access**: Public (Customer checkout page)
- **Response**: Sanitized customer DTO with merchant branding, order amount, allowed providers, and instructions. Privileged merchant credentials are never returned.

### 4.3 Submit Payment Evidence
`POST /api/v1/checkout/sessions/:id/evidence`
- **Access**: Public (Protected by IP rate-limiting)
- **Content-Type**: `application/json` or `multipart/form-data`
- **Request Body (JSON)**:
```json
{
  "provider": "CBE",
  "evidenceType": "TRANSACTION_REFERENCE",
  "evidenceValue": "FT24089A123"
}
```
- **Request Body (Multipart Upload)**:
  - `provider`: "CBE"
  - `receiptImage`: Binary image file (JPEG, PNG, WEBP, PDF up to 5MB)
- **Response**:
```json
{
  "success": true,
  "data": {
    "checkoutSessionId": "ECS-100293",
    "status": "VERIFIED",
    "completedAt": "2026-11-25T21:05:00.000Z",
    "returnUrl": "https://university.edu.et/payment/result",
    "verificationResult": {
      "verified": true,
      "provider": "CBE",
      "transactionReference": "FT24089A123",
      "verifiedAmount": 2000,
      "status": "VERIFIED"
    }
  }
}
```

### 4.4 Get Checkout Session Status
`GET /api/v1/checkout/sessions/:id/status`
- **Access**: Public
- **Response**: Current session status, completed timestamp, return URL, and verification details.

### 4.5 Cancel Checkout Session
`POST /api/v1/checkout/sessions/:id/cancel`
- **Access**: Public
- **Response**: Updates session status to `CANCELLED`.

---

## 5. Security & Isolation Architecture

1. **Unpredictable Session Tokens**: Sessions use high-entropy IDs (`ECS-` + 8 hex chars) and 48-character cryptographic random tokens (`cs_...`).
2. **Tenant Isolation**: Each checkout session is strictly bound to one payment request and one authenticated merchant.
3. **Immutability of Financial Terms**: Transaction amounts, currencies, and receiving accounts are determined by the trusted backend payment request. Customer parameters cannot alter these values.
4. **Anti-Replay / Double-Spend Prevention**: Sessions in `VERIFIED` status cannot be reused or resubmitted.
5. **Open-Redirect Defense**: All `returnUrl` and `cancelUrl` parameters are validated against the merchant's configured `allowedReturnUrls` whitelist.
6. **Rate Limiting**: Evidence submissions are throttled via `checkoutEvidenceLimiter` to mitigate brute-force guessing of bank reference numbers.
7. **Zero Merchant Secrets in Browser**: Privileged API keys (`ep_live_...`, `ep_test_...`) never reach the customer's browser. All queries to bank APIs are dispatched securely from EasyPay backend nodes.

---

## 6. Webhooks & Signatures

Upon verification completion, EasyPay delivers an asynchronous webhook notification signed with HMAC-SHA256:

### Webhook Headers
- `X-EasyPay-Signature`: Hex-encoded HMAC-SHA256 signature calculated as `HMAC_SHA256(timestamp + "." + payload, secret)`.
- `X-EasyPay-Timestamp`: Unix epoch timestamp in seconds.
- `X-EasyPay-Event-Id`: Unique event identifier.

### Payload Schema
```json
{
  "event": "payment.verified",
  "paymentRequestId": "EP-100293",
  "checkoutSessionId": "ECS-100293",
  "merchantId": "merchant-aau-123",
  "transactionReference": "FT24089A123",
  "provider": "CBE",
  "verifiedAmount": 2000,
  "currency": "ETB",
  "verificationStatus": "VERIFIED",
  "verificationTimestamp": "2026-11-25T21:05:00.000Z"
}
```

> **Important**: The browser redirect to `returnUrl` is designed for user experience and is not cryptographic proof of payment. Organizations must verify payment completion using the signed webhook or by querying `GET /api/v1/checkout/sessions/:id/status`.
