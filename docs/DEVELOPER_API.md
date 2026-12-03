# EasyPay Developer Platform & REST API Reference

## Authentication
EasyPay uses API keys for server-to-server merchant integrations.

Include your API key in either of the following HTTP headers:
- `X-API-Key: ep_live_...` or `X-API-Key: ep_test_...`
- `Authorization: Bearer ep_live_...`

---

## 1. Create a Payment Request

```http
POST /api/v1/payment-requests
```

Initiates a pending payment expectation in EasyPay before customer pays.

### Request Headers
```http
Content-Type: application/json
X-API-Key: ep_test_8a7d6e5c4b3a2190fedcba98
```

### Request Body
```json
{
  "externalId": "AAU-STUDENT-2026001",
  "amount": 2000,
  "currency": "ETB",
  "description": "2nd semester course registration",
  "customerReference": "STUDENT-001",
  "expiresInHours": 48,
  "metadata": {
    "student_id": "AAU2026001",
    "faculty": "Computer Science"
  }
}
```

### Success Response (`201 Created`)
```json
{
  "success": true,
  "data": {
    "id": "e93817f2-a1b2-4c3d-8e4f-5a6b7c8d9e0f",
    "merchantId": "m_182937",
    "externalId": "AAU-STUDENT-2026001",
    "amount": "2000.00",
    "currency": "ETB",
    "description": "2nd semester course registration",
    "customerReference": "STUDENT-001",
    "status": "PENDING",
    "expiresAt": "2026-11-27T09:00:00.000Z",
    "createdAt": "2026-11-25T09:00:00.000Z"
  }
}
```

---

## 2. Hosted Checkout Sessions (Recommended)

Generate a hosted, mobile-friendly checkout URL for your customers where they can pick their payment provider and submit their evidence.

```http
POST /api/v1/checkout/sessions
```

### Request Headers
```http
Content-Type: application/json
X-API-Key: ep_test_8a7d6e5c4b3a2190fedcba98
```

### Request Body
```json
{
  "paymentRequestId": "e93817f2-a1b2-4c3d-8e4f-5a6b7c8d9e0f",
  "returnUrl": "https://university.edu.et/payment/result",
  "cancelUrl": "https://university.edu.et/payment/cancel"
}
```

### Response (`201 Created`)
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

### Redirect Customer to Checkout
```javascript
window.location.href = response.checkoutUrl;
```

---

## 3. Verify Payment Directly (Server-to-Server)

Submit payment evidence for automated verification. EasyPay independently queries the bank's receipt endpoint.

```http
POST /api/v1/payment-verifications
```

### A. By Transaction Reference
```json
{
  "paymentRequestId": "e93817f2-a1b2-4c3d-8e4f-5a6b7c8d9e0f",
  "provider": "CBE",
  "evidenceType": "TRANSACTION_REFERENCE",
  "transactionReference": "FT263270ABC"
}
```

### B. By Receipt Sharing Link
```json
{
  "paymentRequestId": "e93817f2-a1b2-4c3d-8e4f-5a6b7c8d9e0f",
  "provider": "CBE",
  "evidenceType": "RECEIPT_URL",
  "receiptUrl": "https://mbreciept.cbe.com.et/fHCx9812A"
}
```

### C. By Receipt Image Upload (Multipart)
```bash
curl -X POST http://localhost:4000/api/v1/payment-verifications \
  -H "X-API-Key: ep_test_YOUR_KEY" \
  -F "paymentRequestId=e93817f2-a1b2-4c3d-8e4f-5a6b7c8d9e0f" \
  -F "provider=CBE" \
  -F "evidenceType=RECEIPT_UPLOAD" \
  -F "receipt=@/path/to/cbe_screenshot.jpg"
```

### Success Response (`200 OK`)
```json
{
  "success": true,
  "data": {
    "verificationId": "v_a1b2c3d4-e5f6-...",
    "status": "VERIFIED",
    "confidenceScore": 1.0,
    "transaction": {
      "reference": "FT263270ABC",
      "provider": "CBE",
      "amount": "2000.00",
      "currency": "ETB",
      "senderName": "Almaz Ayana",
      "receiverAccount": "1000123456789",
      "transactionDate": "2026-11-25T08:45:00.000Z"
    },
    "matchDetails": {
      "amountMatched": true,
      "receiverMatched": true,
      "isDuplicate": false
    }
  }
}
```

---

## 3. Retrieve Verification Result

```http
GET /api/v1/payment-requests/{paymentRequestId}
```

Returns current state of the payment request and linked verified transactions.

---

## 4. Webhook Subsystem & Verification

When a payment is verified, failed, or requires review, EasyPay delivers a signed JSON payload.

### Webhook Headers
```http
Content-Type: application/json
X-EasyPay-Signature: 5a8e2b9c7d1e4f... (HMAC-SHA256 hex)
X-EasyPay-Timestamp: 1732532400
X-EasyPay-Event-Id: evt_8192a7c4
User-Agent: EasyPay-PVaaS-Webhook-Dispatcher/1.0
```

### Event Payload (`payment.verified`)
```json
{
  "event": "payment.verified",
  "event_id": "evt_8192a7c4",
  "timestamp": 1732532400,
  "created_at": "2026-11-25T09:15:22.000Z",
  "data": {
    "payment_request_id": "e93817f2-a1b2-4c3d-8e4f-5a6b7c8d9e0f",
    "external_id": "AAU-STUDENT-2026001",
    "customer_reference": "STUDENT-001",
    "status": "VERIFIED",
    "amount": 2000,
    "currency": "ETB",
    "provider": "CBE",
    "transaction_reference": "FT263270ABC",
    "sender_name": "Almaz Ayana",
    "receiver_account": "1000123456789",
    "confidence_score": 1.0,
    "verified_at": "2026-11-25T09:15:22.000Z"
  }
}
```

### Signature Verification Example (Node.js)

```javascript
const crypto = require('crypto');

function verifyEasyPayWebhook(rawBody, signature, timestamp, secret) {
  // 1. Replay attack protection (reject payloads older than 5 minutes)
  const currentTimestamp = Math.floor(Date.now() / 1000);
  if (Math.abs(currentTimestamp - parseInt(timestamp, 10)) > 300) {
    return false;
  }

  // 2. Compute expected HMAC-SHA256 signature
  const message = `${timestamp}.${rawBody}`;
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(message)
    .digest('hex');

  // 3. Timing-safe comparison to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(signature, 'utf-8'),
    Buffer.from(expectedSignature, 'utf-8')
  );
}
```
