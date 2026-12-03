export const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'EasyPay API - Payment Verification as a Service (PVaaS)',
    version: '2.0.0',
    description: `
EasyPay is a centralized payment verification platform that allows organizations to automatically verify payments made through Ethiopian banks and payment providers.

### Core Value Proposition
One integration. Multiple payment providers. Automated payment verification.

### Supported Providers
- Commercial Bank of Ethiopia (CBE)
- CBE Birr (Commercial Bank of Ethiopia Wallet)
- Bank of Abyssinia (BOA)
- Dashen Bank (Amole & SuperApp)
- Awash Bank
- Wegagen Bank
- Telebirr (Ethio Telecom)
- M-Pesa Ethiopia (Safaricom)
- eBirr / Coopay-Ebirr (Coopbank, NIB & Partner Institutions)
- Zemen Bank
- ZamZam Bank
- Siinqee Bank
- Bunna Bank

### Integration Workflow
1. Register a merchant account and generate an API key (\`ep_live_...\` or \`ep_test_...\`).
2. Create a payment request (\`POST /api/v1/payment-requests\`) with amount and external ID.
3. Customer makes payment via bank or mobile money and submits evidence (transaction reference, receipt link, or receipt upload).
4. Organization submits evidence to EasyPay (\`POST /api/v1/payment-verifications\`).
5. EasyPay queries the bank's receipt endpoint, verifies the transaction, matches amount and receiving accounts, and records the result.
6. EasyPay delivers an authenticated webhook (\`payment.verified\`) signed with HMAC-SHA256 to your configured webhook URL.
`,
  },
  servers: [
    {
      url: '/api/v1',
      description: 'API v1 Gateway',
    },
  ],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key',
        description: 'EasyPay Merchant API Key (e.g. ep_test_... or ep_live_...)',
      },
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Dashboard User Bearer JWT Token',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'AMOUNT_MISMATCH' },
              message: { type: 'string', example: 'Amount paid does not match requested amount.' },
            },
          },
        },
      },
      PaymentRequestInput: {
        type: 'object',
        required: ['amount'],
        properties: {
          externalId: { type: 'string', example: 'STUDENT-1001' },
          amount: { type: 'number', example: 2000 },
          currency: { type: 'string', example: 'ETB', default: 'ETB' },
          description: { type: 'string', example: 'Course registration fee' },
          customerReference: { type: 'string', example: 'STUDENT-1001' },
          expiresAt: { type: 'string', format: 'date-time', example: '2026-12-01T23:59:59Z' },
        },
      },
      PaymentVerificationInput: {
        type: 'object',
        required: ['paymentRequestId', 'provider', 'evidenceType'],
        properties: {
          paymentRequestId: { type: 'string', example: 'EP-100293' },
          provider: {
            type: 'string',
            enum: ['CBE', 'CBEBIRR', 'BOA', 'DASHEN', 'AWASH', 'WEGAGEN', 'TELEBIRR', 'MPESA', 'EBIRR', 'ZEMEN', 'ZAMZAM', 'SIINQEE', 'BUNNA'],
            example: 'CBE',
          },
          evidenceType: {
            type: 'string',
            enum: ['TRANSACTION_REFERENCE', 'RECEIPT_URL', 'RECEIPT_UPLOAD'],
            example: 'TRANSACTION_REFERENCE',
          },
          transactionReference: { type: 'string', example: 'FT263270ABC' },
          receiptUrl: { type: 'string', example: 'https://mbreciept.cbe.com.et/fHCx123' },
        },
      },
    },
  },
  paths: {
    '/payment-requests': {
      post: {
        summary: 'Create a new payment request',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PaymentRequestInput' },
            },
          },
        },
        responses: {
          201: { description: 'Payment request created successfully' },
          400: { description: 'Validation error' },
        },
      },
      get: {
        summary: 'List payment requests',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'List of payment requests' },
        },
      },
    },
    '/payment-verifications': {
      post: {
        summary: 'Submit payment evidence for automated verification',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PaymentVerificationInput' },
            },
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  paymentRequestId: { type: 'string' },
                  provider: { type: 'string' },
                  receiptImage: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Verification result' },
          400: { description: 'Invalid evidence or expired payment request' },
        },
      },
      get: {
        summary: 'List payment verifications',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'List of verifications' },
        },
      },
    },
    '/providers': {
      get: {
        summary: 'List supported payment providers and merchant configuration',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Supported providers' },
        },
      },
    },
    '/webhooks': {
      post: {
        summary: 'Register a webhook endpoint',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        responses: {
          201: { description: 'Webhook endpoint registered' },
        },
      },
      get: {
        summary: 'List webhook endpoints',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'List of registered webhook endpoints' },
        },
      },
    },
    '/dashboard/overview': {
      get: {
        summary: 'Get merchant dashboard metrics and analytics overview',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Dashboard metrics' },
        },
      },
    },
    '/checkout/sessions': {
      post: {
        summary: 'Create a new hosted checkout session',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['paymentRequestId'],
                properties: {
                  paymentRequestId: { type: 'string', example: 'EP-100293' },
                  returnUrl: { type: 'string', example: 'https://university.edu.et/payment/result' },
                  cancelUrl: { type: 'string', example: 'https://university.edu.et/payment/cancel' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Checkout session created successfully' },
          400: { description: 'Invalid payment request or return URL' },
          404: { description: 'Payment request not found' },
        },
      },
      get: {
        summary: 'List merchant checkout sessions',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'List of checkout sessions' },
        },
      },
    },
    '/checkout/sessions/{id}': {
      get: {
        summary: 'Retrieve checkout session for customer payment page (Public)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Checkout session and provider instructions' },
          404: { description: 'Checkout session not found' },
        },
      },
    },
    '/checkout/sessions/{id}/evidence': {
      post: {
        summary: 'Submit payment evidence from customer checkout page (Public)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['provider', 'evidenceType'],
                properties: {
                  provider: { type: 'string', example: 'CBE' },
                  evidenceType: { type: 'string', enum: ['TRANSACTION_REFERENCE', 'RECEIPT_URL', 'RECEIPT_UPLOAD'], example: 'TRANSACTION_REFERENCE' },
                  evidenceValue: { type: 'string', example: 'FT24089A123' },
                  transactionReference: { type: 'string', example: 'FT24089A123' },
                  receiptUrl: { type: 'string' },
                },
              },
            },
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['provider'],
                properties: {
                  provider: { type: 'string', example: 'CBE' },
                  receiptImage: { type: 'string', format: 'binary' },
                  evidenceType: { type: 'string', default: 'RECEIPT_UPLOAD' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Verification result and updated session status' },
          400: { description: 'Session expired or already verified' },
        },
      },
    },
    '/checkout/sessions/{id}/status': {
      get: {
        summary: 'Get current checkout session status and verification progress (Public)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Session status' },
        },
      },
    },
    '/checkout/config': {
      get: {
        summary: 'Get merchant checkout customization and branding',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Merchant checkout configuration' },
        },
      },
      put: {
        summary: 'Update merchant checkout customization, logo, brand color, and allowed providers',
        security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Updated checkout configuration' },
        },
      },
    },
  },
};
