# ⚡ EasyPay Partner Integration Guide

> **Connect Your Website, App, or ERP to EasyPay in Under 5 Minutes.**  
> Accept and instantly verify payments via **Commercial Bank of Ethiopia (CBE)**, **Telebirr**, **Bank of Abyssinia**, **Dashen Bank**, and **Awash Bank** with zero manual slip checks.

---

## 🚀 How It Works (4 Simple Steps)

```
[CUSTOMER ON YOUR WEBSITE]
         │ (Clicks "Pay with EasyPay")
         ▼
[YOUR BACKEND SERVER]
         │ (Calls EasyPay API to create Checkout Session)
         ▼
[EASYPAY HOSTED CHECKOUT PAGE]
         │ (Customer selects CBE / Telebirr, makes transfer, enters FT / Trans No)
         ▼
[EASYPAY VERIFICATION ENGINE]
         │ (Validates transaction directly against bank ledger)
         ▼
[SIGNED WEBHOOK TO YOUR BACKEND]  ───▶  [CUSTOMER REDIRECTED TO YOUR SUCCESS PAGE]
(Your backend fulfills the order)        (Customer sees instant confirmation)
```

---

## 🛠️ Option 1: Node.js / TypeScript (Using EasyPay SDK)

### 1. Install or Import SDK
```bash
# In your project:
npm install @easypay/sdk
```
*(Or drop `packages/sdk` directly into your codebase)*

### 2. Create Checkout Session (3 Lines of Code)
```javascript
const { EasyPay } = require('@easypay/sdk');

const easypay = new EasyPay({
  apiKey: 'ep_test_8a7d6e5c4b3a2190fedcba98', // Your EasyPay Merchant API Key
  baseUrl: 'http://localhost:4000/api/v1',     // Production: https://api.easypay.et/api/v1
  webhookSecret: 'whsec_your_secret_key',
});

app.post('/api/create-order', async (req, res) => {
  // Generate Hosted Checkout URL in 1 call:
  const session = await easypay.checkout.create({
    amount: 500, // Amount in ETB
    reference: 'ORD-2026-9081',
    description: 'Course Registration / Online Order',
    customer: {
      name: 'Abebe Kebede',
      phone: '+251911223344',
    },
    returnUrl: 'https://mywebsite.com/order-success?orderId=ORD-2026-9081',
    cancelUrl: 'https://mywebsite.com/cart',
  });

  // Redirect your customer to the EasyPay Checkout URL!
  res.json({ checkoutUrl: session.checkoutUrl });
});
```

### 3. Receive Verified Webhook
```javascript
app.post('/api/webhook', (req, res) => {
  // Cryptographically verify HMAC-SHA256 signature
  const verification = easypay.webhooks.verify({
    payload: req.body,
    signature: req.headers['x-easypay-signature'],
    timestamp: req.headers['x-easypay-timestamp'],
  });

  if (verification.valid && verification.status === 'VERIFIED') {
    const { externalId, transactionReference, provider, verifiedAmount } = verification;
    console.log(`✅ Order ${externalId} confirmed via ${provider}! Ref: ${transactionReference}`);
    
    // Fulfill order, activate course, or deliver goods!
  }

  res.status(200).json({ received: true });
});
```

---

## 🐍 Option 2: Python (FastAPI / Django / Flask)

### 1. Helper Script
```python
# easypay.py
from easypay import EasyPay

easypay = EasyPay(
    api_key="ep_test_8a7d6e5c4b3a2190fedcba98",
    base_url="http://localhost:4000/api/v1",
    webhook_secret="whsec_your_secret_key"
)

# Create Checkout
session = easypay.create_checkout_session(
    amount=250.0,
    reference="INV-5541",
    description="Monthly Subscription",
    customer={"name": "Almaz Ayana", "phone": "+251911223344"},
    return_url="https://mywebsite.com/payment/success",
    cancel_url="https://mywebsite.com/payment/cancel"
)

print("Redirect customer to:", session["checkout_url"])
```

---

## 🐘 Option 3: PHP / Laravel / WordPress

```php
<?php
// Create Checkout Session
$apiKey = "ep_test_8a7d6e5c4b3a2190fedcba98";
$baseUrl = "http://localhost:4000/api/v1";

// 1. Create Payment Request
$prPayload = json_encode([
    "externalId" => "ORD-10023",
    "reference" => "ORD-10023",
    "amount" => 1500,
    "currency" => "ETB",
    "description" => "Product Purchase"
]);

$ch = curl_init("$baseUrl/payment-requests");
curl_setopt($ch, CURLOPT_HTTPHEADER, ["Content-Type: application/json", "x-api-key: $apiKey"]);
curl_setopt($ch, CURLOPT_POSTFIELDS, $prPayload);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
$prResponse = json_decode(curl_exec($ch), true);
$prId = $prResponse['paymentRequestId'];

// 2. Generate Checkout URL
$sessionPayload = json_encode([
    "paymentRequestId" => $prId,
    "returnUrl" => "https://mywebsite.com/thank-you?orderId=ORD-10023"
]);

$ch2 = curl_init("$baseUrl/checkout/sessions");
curl_setopt($ch2, CURLOPT_HTTPHEADER, ["Content-Type: application/json", "x-api-key: $apiKey"]);
curl_setopt($ch2, CURLOPT_POSTFIELDS, $sessionPayload);
curl_setopt($ch2, CURLOPT_RETURNTRANSFER, true);
$session = json_decode(curl_exec($ch2), true);

// 3. Redirect Customer
header("Location: " . $session['checkoutUrl']);
exit();
?>
```

---

## 🌐 Option 4: Direct REST API (cURL / Any Language)

### Step 1: Create Payment Request
```bash
curl -X POST http://localhost:4000/api/v1/payment-requests \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_API_KEY" \
  -d '{
    "externalId": "INV-10928",
    "reference": "INV-10928",
    "amount": 1200,
    "currency": "ETB",
    "description": "Tuition Fee / Online Order"
  }'
```

### Step 2: Create Checkout Session
```bash
curl -X POST http://localhost:4000/api/v1/checkout/sessions \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_API_KEY" \
  -d '{
    "paymentRequestId": "PASTE_PAYMENT_REQUEST_ID",
    "returnUrl": "https://mycompany.com/success",
    "cancelUrl": "https://mycompany.com/cancel"
  }'
```
**Response:**
```json
{
  "success": true,
  "checkoutSessionId": "ECS-90A81C",
  "checkoutUrl": "http://localhost:5173/pay/ECS-90A81C",
  "status": "AWAITING_PAYMENT"
}
```

---

## 🏦 Real Bank Receiving Accounts Configured

Your EasyPay instance is pre-configured with real recipient accounts:

| Provider | Recipient Account / Phone | Beneficiary Name |
| :--- | :--- | :--- |
| **Commercial Bank of Ethiopia (CBE)** | `1000374062647` | **Getachew** |
| **Telebirr (Ethio Telecom)** | `0980542838` / `+251980542838` | **Getachew** |

When customers check out, EasyPay instructs them to pay to these exact details, and verifies that the funds arrived directly in your account!
