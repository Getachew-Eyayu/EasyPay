import React, { useState } from 'react';
import {
  BookOpen,
  Code2,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  Terminal,
  Webhook,
  ArrowRight,
  Zap,
} from 'lucide-react';

export const DeveloperDocsPage: React.FC = () => {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'sdk' | 'hosted' | 'api' | 'python'>('sdk');

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const nodeSdkSnippet = `// ⚡ Integrate EasyPay in 3 lines of code!
import { EasyPay } from '@easypay/sdk';

const easypay = new EasyPay({
  apiKey: 'ep_live_YOUR_API_KEY', // Your EasyPay Merchant Key
  baseUrl: 'http://localhost:4000/api/v1',
  webhookSecret: 'whsec_YOUR_SECRET'
});

// 1. Create Checkout Session
app.post('/api/checkout', async (req, res) => {
  const session = await easypay.checkout.create({
    amount: 500, // ETB
    reference: 'ORD-10928',
    description: 'Order Payment',
    returnUrl: 'https://mycompany.et/order-success?orderId=ORD-10928',
    cancelUrl: 'https://mycompany.et/cart'
  });

  // 2. Redirect customer
  res.redirect(session.checkoutUrl);
});

// 3. Listen for Bank-Verified Webhook
app.post('/api/webhook', (req, res) => {
  const event = easypay.webhooks.verify({
    payload: req.body,
    signature: req.headers['x-easypay-signature'],
    timestamp: req.headers['x-easypay-timestamp']
  });

  if (event.valid && event.status === 'VERIFIED') {
    console.log(\`Payment of \${event.verifiedAmount} ETB verified via \${event.provider}!\`);
    // Fulfill order in your database
  }
  res.sendStatus(200);
});`;

  const pythonSnippet = `# 🐍 EasyPay Python Integration
from easypay import EasyPay

easypay = EasyPay(
    api_key="ep_live_YOUR_API_KEY",
    base_url="http://localhost:4000/api/v1",
    webhook_secret="whsec_YOUR_SECRET"
)

# 1. Create Checkout Session
session = easypay.create_checkout_session(
    amount=500.0,
    reference="INV-2026-001",
    description="Tuition Fee / Online Order",
    return_url="https://mycompany.et/order-success?ref=INV-2026-001"
)

# Redirect customer to:
print("Redirect to:", session["checkout_url"])`;

  const curlCreatePayment = `curl -X POST http://localhost:4000/api/v1/checkout/sessions \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ep_test_8a7d6e5c4b3a2190fedcba98" \\
  -d '{
    "paymentRequestId": "PAYMENT_REQUEST_ID",
    "returnUrl": "https://mycompany.et/success",
    "cancelUrl": "https://mycompany.et/cancel"
  }'`;

  const curlSubmitVerification = `curl -X POST http://localhost:4000/api/v1/payment-verifications \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ep_test_YOUR_KEY" \\
  -d '{
    "paymentRequestId": "EP-100293",
    "provider": "CBE",
    "evidenceType": "TRANSACTION_REFERENCE",
    "transactionReference": "FT263270ABC"
  }'`;

  const nodeIntegrationSnippet = `import express from 'express';
import crypto from 'crypto';

const app = express();
app.use(express.json());

const EASYPAY_API_KEY = process.env.EASYPAY_API_KEY;
const WEBHOOK_SECRET = process.env.EASYPAY_WEBHOOK_SECRET;

// 1. Create payment request
async function createTuitionPayment(studentId, amount) {
  const response = await fetch('http://localhost:4000/api/v1/payment-requests', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': EASYPAY_API_KEY,
    },
    body: JSON.stringify({
      externalId: studentId,
      amount: amount,
      currency: 'ETB',
      description: 'Tuition Registration',
    }),
  });
  return response.json();
}

// 2. Submit customer payment reference
async function verifyPayment(paymentRequestId, provider, reference) {
  const response = await fetch('http://localhost:4000/api/v1/payment-verifications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': EASYPAY_API_KEY,
    },
    body: JSON.stringify({
      paymentRequestId,
      provider,
      evidenceType: 'TRANSACTION_REFERENCE',
      transactionReference: reference,
    }),
  });
  return response.json();
}

// 3. Webhook listener for authenticated real-time fulfillment
app.post('/api/webhooks/easypay', (req, res) => {
  const signature = req.headers['x-easypay-signature'];
  const timestamp = req.headers['x-easypay-timestamp'];
  const rawBody = JSON.stringify(req.body);

  // Verify HMAC-SHA256 signature
  const expectedSignature = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(\`\${timestamp}.\${rawBody}\`)
    .digest('hex');

  if (signature !== expectedSignature) {
    return res.status(401).send('Invalid signature');
  }

  const { event, externalId, status } = req.body;
  if (event === 'payment.verified' && status === 'VERIFIED') {
    // 4. Complete enrollment or order in your database
    completeStudentRegistration(externalId);
  }

  res.sendStatus(200);
});`;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center space-x-2 text-xs font-semibold text-[#5547E8] bg-[#5547E8]/10 px-3 py-1 rounded-full w-fit mb-2">
          <BookOpen className="w-3.5 h-3.5" />
          <span>Developer Integration Guide</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">EasyPay API Documentation</h1>
        <p className="text-sm text-gray-500 mt-1">
          Automate payment verification across Ethiopian banks and mobile money providers with our unified REST API.
        </p>
      </div>

      {/* Fast Integration Tabs */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Connect in 3 Minutes</h2>
            <p className="text-xs text-gray-500">Choose your framework to copy-paste instant integration code.</p>
          </div>
          <div className="flex items-center space-x-1 bg-gray-100 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setActiveTab('sdk')}
              className={`px-3 py-1.5 rounded-lg transition ${activeTab === 'sdk' ? 'bg-white shadow text-[#5547E8]' : 'text-gray-600 hover:text-gray-900'}`}
            >
              Node.js SDK
            </button>
            <button
              onClick={() => setActiveTab('python')}
              className={`px-3 py-1.5 rounded-lg transition ${activeTab === 'python' ? 'bg-white shadow text-[#5547E8]' : 'text-gray-600 hover:text-gray-900'}`}
            >
              Python
            </button>
            <button
              onClick={() => setActiveTab('api')}
              className={`px-3 py-1.5 rounded-lg transition ${activeTab === 'api' ? 'bg-white shadow text-[#5547E8]' : 'text-gray-600 hover:text-gray-900'}`}
            >
              cURL / REST
            </button>
          </div>
        </div>

        {activeTab === 'sdk' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Install package or copy <code className="text-[#5547E8] font-bold">@easypay/sdk</code></span>
              <button onClick={() => copyCode(nodeSdkSnippet, 'tab-node')} className="text-[#5547E8] hover:underline flex items-center">
                {copiedSection === 'tab-node' ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                Copy Code
              </button>
            </div>
            <pre className="p-4 bg-gray-900 text-emerald-400 font-mono text-[11px] rounded-xl overflow-x-auto leading-relaxed">
              {nodeSdkSnippet}
            </pre>
          </div>
        )}

        {activeTab === 'python' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Python 3.8+ using <code className="text-[#5547E8] font-bold">easypay.py</code></span>
              <button onClick={() => copyCode(pythonSnippet, 'tab-py')} className="text-[#5547E8] hover:underline flex items-center">
                {copiedSection === 'tab-py' ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                Copy Code
              </button>
            </div>
            <pre className="p-4 bg-gray-900 text-emerald-400 font-mono text-[11px] rounded-xl overflow-x-auto leading-relaxed">
              {pythonSnippet}
            </pre>
          </div>
        )}

        {activeTab === 'api' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Direct HTTP request to Hosted Checkout endpoint</span>
              <button onClick={() => copyCode(curlCreatePayment, 'tab-curl')} className="text-[#5547E8] hover:underline flex items-center">
                {copiedSection === 'tab-curl' ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                Copy Code
              </button>
            </div>
            <pre className="p-4 bg-gray-900 text-emerald-400 font-mono text-[11px] rounded-xl overflow-x-auto leading-relaxed">
              {curlCreatePayment}
            </pre>
          </div>
        )}
      </div>

      {/* OpenAPI Swagger Link */}
      <div className="bg-[#5547E8]/5 border border-[#5547E8]/20 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-gray-900 flex items-center">
            <Zap className="w-4 h-4 text-[#5547E8] mr-2" />
            Interactive Swagger / OpenAPI 3.0
          </h2>
          <p className="text-xs text-gray-600 mt-1">
            Test live endpoints directly in your browser with schema validation and example payloads.
          </p>
        </div>
        <a
          href="/api-docs"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] transition-all shadow-sm"
        >
          Open Swagger UI
          <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
        </a>
      </div>

      {/* Workflow Step-by-Step */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 sm:p-8 space-y-6">
        <h2 className="text-lg font-bold text-gray-900">Full 6-Step Integration Workflow</h2>

        <div className="space-y-4 text-xs text-gray-600 leading-relaxed">
          <div className="p-4 bg-gray-50 rounded-xl border border-gray-200/80">
            <h3 className="font-bold text-gray-900 text-sm mb-1">Step 1: Create a Payment Request</h3>
            <p className="mb-3">
              Your server calls <code className="bg-gray-200 text-gray-800 px-1 py-0.5 rounded font-mono">POST /api/v1/payment-requests</code> with your customer reference and amount.
            </p>
            <div className="relative">
              <pre className="p-3 bg-gray-900 text-emerald-400 font-mono text-[11px] rounded-lg overflow-x-auto">
                {curlCreatePayment}
              </pre>
              <button
                onClick={() => copyCode(curlCreatePayment, 'curl1')}
                className="absolute top-2.5 right-2.5 p-1 text-gray-400 hover:text-white bg-gray-800 rounded"
              >
                {copiedSection === 'curl1' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="p-4 bg-gray-50 rounded-xl border border-gray-200/80">
            <h3 className="font-bold text-gray-900 text-sm mb-1">Step 2: Submit Customer Payment Evidence</h3>
            <p className="mb-3">
              When the customer transfers funds via CBE, BOA, Telebirr, or Dashen, forward their transaction reference or receipt URL to <code className="bg-gray-200 text-gray-800 px-1 py-0.5 rounded font-mono">POST /api/v1/payment-verifications</code>.
            </p>
            <div className="relative">
              <pre className="p-3 bg-gray-900 text-emerald-400 font-mono text-[11px] rounded-lg overflow-x-auto">
                {curlSubmitVerification}
              </pre>
              <button
                onClick={() => copyCode(curlSubmitVerification, 'curl2')}
                className="absolute top-2.5 right-2.5 p-1 text-gray-400 hover:text-white bg-gray-800 rounded"
              >
                {copiedSection === 'curl2' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="p-4 bg-gray-50 rounded-xl border border-gray-200/80">
            <h3 className="font-bold text-gray-900 text-sm mb-1">Step 3: Process HMAC-SHA256 Signed Webhook</h3>
            <p className="mb-3">
              EasyPay sends a cryptographically signed webhook notification to your server when bank verification succeeds or fails.
            </p>
            <div className="relative">
              <pre className="p-3 bg-gray-900 text-emerald-400 font-mono text-[11px] rounded-lg overflow-x-auto">
                {nodeIntegrationSnippet}
              </pre>
              <button
                onClick={() => copyCode(nodeIntegrationSnippet, 'node')}
                className="absolute top-2.5 right-2.5 p-1 text-gray-400 hover:text-white bg-gray-800 rounded"
              >
                {copiedSection === 'node' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
