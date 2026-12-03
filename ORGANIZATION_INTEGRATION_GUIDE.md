# EasyPay PVaaS - Organization Integration Guide
### Connect Your Enterprise, University, Airline, or E-Commerce System in 3 Simple Steps

Welcome to **EasyPay** — Ethiopia's first centralized **Payment Verification as a Service (PVaaS)**. EasyPay verifies customer payments in real-time directly against Ethiopian bank ledgers (Commercial Bank of Ethiopia, Telebirr, Bank of Abyssinia, Dashen Bank, Awash Bank, Safaricom M-Pesa, Wegagen Bank, Siinqee Bank) **without requiring merchant phones, Android SMS-forwarders, or manual screenshot checking**.

---

## ⚡ The 3-Step Integration Flow

```
[ Customer ]                [ Your Backend / Store ]               [ EasyPay Engine ]             [ Ethiopian Bank Ledger ]
     │                                 │                                    │                                  │
     │── 1. Clicks "Pay" ─────────────►│                                    │                                  │
     │                                 │── 2. Create Payment / Checkout ───►│                                  │
     │                                 │◄── Returns checkoutUrl ────────────│                                  │
     │◄── 3. Redirect to checkoutUrl ──│                                    │                                  │
     │                                                                      │                                  │
     │── 4. Enters Ref or Receipt Link ────────────────────────────────────►│── 5. Real-Time Query ──────────►│
     │                                                                      │◄── Verified Status ──────────────│
     │                                 │◄── 6. Signed Webhook Notification ─│                                  │
     │                                 │   (HMAC-SHA256 Signature)          │                                  │
     │◄── 7. Instant Order Fulfilled ──│                                    │                                  │
```

---

## 📋 Step 1: Get Your API Key & Configure Your Bank Account

1. Log in to your **EasyPay Merchant Dashboard** (`https://dashboard.easypay.et` or local `http://localhost:5173`).
2. Navigate to **API Credentials** (`/api-keys`):
   - Copy your **Sandbox Key** (`ep_test_...`) for development and testing.
   - Generate your **Production Live Key** (`ep_live_...`) for real customer payments.
3. Navigate to **Payment Providers** (`/providers`):
   - Add your company receiving accounts (e.g. Your CBE Account Number, Telebirr Till/Shortcode, Bank of Abyssinia Account).
   - EasyPay will match customer payments against these verified corporate accounts.

---

## 💻 Step 2: Create a Payment Request or Hosted Checkout Session

When a customer checks out on your website, mobile app, or ERP, call EasyPay's API from your server.

### Option A: Using Hosted Checkout (Zero Frontend Development)
EasyPay provides a pre-built, responsive hosted checkout page supporting all Ethiopian banks with step-by-step payment instructions.

#### 1. Node.js / TypeScript (Official SDK)
```bash
npm install @easypay/sdk
```

```typescript
import { EasyPay } from '@easypay/sdk';

const easypay = new EasyPay({
  apiKey: process.env.EASYPAY_API_KEY!, // ep_live_... or ep_test_...
  baseUrl: 'https://api.easypay.et/api/v1', // or http://localhost:4000/api/v1
});

// Create checkout session when customer clicks "Checkout"
app.post('/api/create-order', async (req, res) => {
  const session = await easypay.checkout.create({
    amount: 1500.00, // Amount in ETB
    reference: `ORD-${Date.now()}`, // Your internal Order ID
    description: 'Tuition Fee / Product Purchase',
    returnUrl: 'https://yourstore.et/checkout/success',
    cancelUrl: 'https://yourstore.et/cart',
    customer: {
      name: 'Abebe Bikila',
      phone: '0911223344',
      email: 'abebe@example.et',
    },
  });

  // Redirect customer browser to the EasyPay hosted checkout screen:
  res.json({ checkoutUrl: session.checkoutUrl });
});
```

#### 2. Python (Django, Flask, FastAPI)
```python
import os
import requests

EASYPAY_API_KEY = os.environ.get("EASYPAY_API_KEY")
EASYPAY_URL = "https://api.easypay.et/api/v1"

def create_checkout(order_id, amount_etb, customer_name, customer_phone):
    # Step 1: Create Payment Request
    headers = {
        "Content-Type": "application/json",
        "x-api-key": EASYPAY_API_KEY,
    }
    pr_payload = {
        "externalId": order_id,
        "amount": amount_etb,
        "currency": "ETB",
        "description": f"Order #{order_id}",
        "customerReference": f"{customer_name} ({customer_phone})"
    }
    pr_res = requests.post(f"{EASYPAY_URL}/payment-requests", json=pr_payload, headers=headers).json()
    payment_request_id = pr_res["paymentRequestId"]

    # Step 2: Create Checkout Session
    session_payload = {
        "paymentRequestId": payment_request_id,
        "returnUrl": f"https://yourstore.et/orders/{order_id}/success",
        "cancelUrl": "https://yourstore.et/cart"
    }
    session_res = requests.post(f"{EASYPAY_URL}/checkout/sessions", json=session_payload, headers=headers).json()
    
    return session_res["checkoutUrl"] # Redirect customer to this URL
```

#### 3. Standard cURL Snippet
```bash
# 1. Create Payment Request
curl -X POST https://api.easypay.et/api/v1/payment-requests \
  -H "Content-Type: application/json" \
  -H "x-api-key: ep_live_YOUR_API_KEY" \
  -d '{
    "externalId": "INV-2026-001",
    "amount": 2500.00,
    "currency": "ETB",
    "description": "Enterprise Subscription"
  }'

# Response returns: { "paymentRequestId": "pr_abc123..." }

# 2. Generate Hosted Checkout URL
curl -X POST https://api.easypay.et/api/v1/checkout/sessions \
  -H "Content-Type: application/json" \
  -H "x-api-key: ep_live_YOUR_API_KEY" \
  -d '{
    "paymentRequestId": "pr_abc123...",
    "returnUrl": "https://myorganization.et/success",
    "cancelUrl": "https://myorganization.et/cancel"
  }'

# Response returns: { "checkoutUrl": "https://checkout.easypay.et/pay/ECS-..." }
```

---

## 🔔 Step 3: Listen for Bank-Verified Webhooks

Once the customer enters their bank receipt or confirmation link, EasyPay contacts the bank ledger directly. As soon as the transaction is confirmed, EasyPay sends a signed HTTP POST notification to your server.

### Webhook Security & HMAC-SHA256 Signature
EasyPay signs every webhook payload using your webhook secret (`whsec_...`) with an anti-replay timestamp:
- Header `X-EasyPay-Signature`: HMAC-SHA256 hash of `timestamp + "." + raw_payload`.
- Header `X-EasyPay-Timestamp`: Unix timestamp (in seconds).
- Header `X-EasyPay-Event-Id`: Unique event deduplication ID.

### Node.js / Express Webhook Handler
```typescript
import express from 'express';
import crypto from 'crypto';

const app = express();
// Keep raw body for cryptographic verification
app.use(express.json());

const WEBHOOK_SECRET = process.env.EASYPAY_WEBHOOK_SECRET!; // whsec_...

function verifyEasyPayWebhook(payloadString: string, signature: string, timestamp: string): boolean {
  // Reject replayed requests older than 5 minutes (300 seconds)
  const currentTime = Math.floor(Date.now() / 1000);
  if (Math.abs(currentTime - parseInt(timestamp, 10)) > 300) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(`${timestamp}.${payloadString}`)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature, 'utf-8'),
    Buffer.from(expectedSignature, 'utf-8')
  );
}

app.post('/api/easypay-webhook', (req, res) => {
  const signature = req.headers['x-easypay-signature'] as string;
  const timestamp = req.headers['x-easypay-timestamp'] as string;
  const payloadString = JSON.stringify(req.body);

  if (!verifyEasyPayWebhook(payloadString, signature, timestamp)) {
    return res.status(401).send('Invalid signature or timestamp expired');
  }

  const event = req.body;

  if (event.event === 'payment.verified') {
    const orderId = event.data.externalId;
    const verifiedAmount = event.data.verifiedAmount;
    const provider = event.data.provider; // e.g. "CBE", "TELEBIRR", "BOA"
    const bankRef = event.data.transactionReference; // e.g. "FT263270ABC"

    console.log(`Payment confirmed! Order: ${orderId}, Amount: ${verifiedAmount} ETB via ${provider} (${bankRef})`);

    // TODO: Mark order as PAID in your ERP/database and notify customer
  }

  // Always return 200 OK immediately
  res.status(200).json({ received: true });
});
```

### Python Webhook Handler
```python
import hmac
import hashlib
import time
import json
from flask import Flask, request, jsonify

app = Flask(__name__)
WEBHOOK_SECRET = "whsec_YOUR_SECRET"

@app.route("/api/easypay-webhook", methods=["POST"])
def easypay_webhook():
    signature = request.headers.get("X-EasyPay-Signature")
    timestamp = request.headers.get("X-EasyPay-Timestamp")
    raw_payload = request.get_data(as_text=True)

    # 1. Anti-Replay Protection: Reject requests older than 5 minutes
    if abs(int(time.time()) - int(timestamp)) > 300:
        return "Expired timestamp", 400

    # 2. HMAC-SHA256 Signature Verification
    message = f"{timestamp}.{raw_payload}".encode("utf-8")
    expected_sig = hmac.new(WEBHOOK_SECRET.encode("utf-8"), message, hashlib.sha256).hexdigest()

    if not hmac.compare_digest(expected_sig, signature):
        return "Unauthorized signature", 401

    event = json.loads(raw_payload)

    if event.get("event") == "payment.verified":
        order_id = event["data"]["externalId"]
        amount = event["data"]["verifiedAmount"]
        bank_tx_ref = event["data"]["transactionReference"]
        # Fulfill your order here!
        print(f"Verified payment for order {order_id} of {amount} ETB. Bank Ref: {bank_tx_ref}")

    return jsonify({"received": True}), 200
```

---

## 🏛 Ethiopian Provider Codes & Expected References

| Bank / Provider | Code | How Customers Pay & Reference Format |
| :--- | :--- | :--- |
| **Commercial Bank of Ethiopia** | `CBE` | CBE Mobile App "Share Receipt" link (e.g. `https://mbreciept.cbe.com.et/v2-...`) or FT code (`FT...`) |
| **Ethio Telecom Telebirr** | `TELEBIRR` | Telebirr Transaction No / Invoice No (`RA...`, `DET...`, `PK...`) or receipt link |
| **Bank of Abyssinia** | `BOA` | Online Slip Reference Number (`FT...` or Slip ID) |
| **Dashen Bank (Amole)** | `DASHEN` | Dashen transaction confirmation reference / receipt link |
| **Awash Bank** | `AWASH` | AwashPay Digital slip code |
| **Safaricom M-Pesa** | `MPESA` | Safaricom M-Pesa Transaction code |
| **Wegagen Bank** | `WEGAGEN` | Wegagen digital portal transaction reference |
| **Siinqee Bank** | `SIINQEE` | Siinqee online receipt code |

---

## 🧪 Testing in Development & Sandbox Mode

You can test full end-to-end payment flows without spending real money using your Sandbox API Key (`ep_test_...`):

1. Submit payments with reference prefix `MOCK-CBE-1001` or `MOCK-TELEBIRR-1002`.
2. In Sandbox mode, EasyPay will instantly simulate bank confirmation and dispatch real HMAC-signed webhooks to your local webhook listener.
3. Test edge cases: `MOCK-FAIL-001` simulates a rejected/expired payment, triggering `payment.failed`.

---

## 🛡️ Production Checklist for Organizations

- [ ] Replaced Sandbox Key (`ep_test_...`) with Live Production Key (`ep_live_...`).
- [ ] Configured Webhook Endpoint with HTTPS (e.g., `https://yourdomain.et/api/webhook`).
- [ ] Stored `EASYPAY_API_KEY` and `EASYPAY_WEBHOOK_SECRET` in environment variables (never in source code).
- [ ] Verified HMAC signature on all incoming webhooks.
- [ ] Configured exact corporate account numbers under **Payment Providers**.

For enterprise integrations and dedicated institutional bank channels, contact: **support@easypay.et**.
