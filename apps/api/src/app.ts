import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import routes from './routes';
import { errorHandler } from './middleware/error.middleware';
import { generalRateLimiter } from './middleware/rate-limit.middleware';
import { swaggerDefinition } from './docs/swagger';

const app = express();

// Trust reverse proxy (Nginx, Cloudflare, load balancer) for client IP rate limiting
app.set('trust proxy', 1);

// Security Headers
app.use(helmet({
  contentSecurityPolicy: false, // Allows Swagger UI assets
}));

// Safe CORS Configuration
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : null;

app.use(cors({
  origin: (origin, callback) => {
    // Allow server-to-server or tool requests (curl, Postman, mobile SDKs)
    if (!origin) return callback(null, true);
    // In development or if wildcard configured
    if (!allowedOrigins || allowedOrigins.includes('*') || process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy violation: origin ${origin} is not allowed.`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'x-api-key',
    'X-Forwarder-Token',
    'x-source-id',
    'idempotency-key',
    'x-session-token',
  ],
}));

// Request Body Parser with Size Limits
app.use(express.json({ limit: '500kb' }));
app.use(express.urlencoded({ extended: true, limit: '500kb' }));

// Root API Discovery & Browser Welcome
app.get('/', (req, res) => {
  // If browser requests HTML, render a clean, interactive landing view
  if (req.accepts('html')) {
    return res.status(200).send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>EasyPay API Engine</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
          body { font-family: 'Plus Jakarta Sans', sans-serif; }
        </style>
      </head>
      <body class="bg-gray-50 text-gray-900 min-h-screen flex items-center justify-center p-4">
        <div class="max-w-xl w-full bg-white rounded-3xl border border-gray-200 shadow-xl p-8 space-y-6">
          <div class="flex items-center justify-between">
            <div class="flex items-center space-x-3">
              <div class="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#5547E8] to-[#7c6ff7] flex items-center justify-center text-white font-black text-xl shadow-lg shadow-[#5547E8]/30">
                EP
              </div>
              <div>
                <h1 class="text-xl font-extrabold text-gray-900">EasyPay API Engine</h1>
                <p class="text-xs text-gray-500">Payment Verification as a Service (PVaaS)</p>
              </div>
            </div>
            <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
              <span class="w-2 h-2 rounded-full bg-emerald-500 mr-2 animate-pulse"></span>
              200 OK Online
            </span>
          </div>

          <div class="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-2 text-xs text-gray-600">
            <div class="flex justify-between py-1 border-b border-gray-200/60">
              <span class="text-gray-400">Environment</span>
              <span class="font-bold text-gray-800">${process.env.NODE_ENV || 'development'}</span>
            </div>
            <div class="flex justify-between py-1 border-b border-gray-200/60">
              <span class="text-gray-400">Core Port</span>
              <span class="font-mono font-bold text-[#5547E8]">4000</span>
            </div>
            <div class="flex justify-between py-1 border-b border-gray-200/60">
              <span class="text-gray-400">Active Bank Ledgers</span>
              <span class="font-bold text-gray-800">CBE, Telebirr, Abyssinia, Dashen, Awash</span>
            </div>
            <div class="flex justify-between py-1">
              <span class="text-gray-400">Platform Gateway</span>
              <span class="font-bold text-emerald-700">Multi-Tenant PVaaS Live Engine</span>
            </div>
          </div>

          <div class="space-y-3">
            <span class="text-xs font-bold uppercase tracking-wider text-gray-400 block">Available Portals & Tools</span>
            
            <a href="/api-docs" class="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 hover:border-[#5547E8] hover:bg-[#5547E8]/5 transition group">
              <div class="flex items-center space-x-3">
                <span class="text-xl">⚡</span>
                <div>
                  <h4 class="text-xs font-bold text-gray-900 group-hover:text-[#5547E8]">Swagger Interactive API Docs</h4>
                  <p class="text-[11px] text-gray-500">Test all endpoints with example payloads (/api-docs)</p>
                </div>
              </div>
              <span class="text-xs font-bold text-[#5547E8]">&rarr;</span>
            </a>

            <a href="http://localhost:5173" class="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 hover:border-[#5547E8] hover:bg-[#5547E8]/5 transition group">
              <div class="flex items-center space-x-3">
                <span class="text-xl">📊</span>
                <div>
                  <h4 class="text-xs font-bold text-gray-900 group-hover:text-[#5547E8]">Merchant Dashboard & Hosted Checkout</h4>
                  <p class="text-[11px] text-gray-500">Live dashboard, API keys, and checkout preview (Port 5173)</p>
                </div>
              </div>
              <span class="text-xs font-bold text-[#5547E8]">&rarr;</span>
            </a>

            <a href="http://localhost:5000" class="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 hover:border-[#5547E8] hover:bg-[#5547E8]/5 transition group">
              <div class="flex items-center space-x-3">
                <span class="text-xl">🛍️</span>
                <div>
                  <h4 class="text-xs font-bold text-gray-900 group-hover:text-[#5547E8]">Sheger Market (E-Commerce Store Demo)</h4>
                  <p class="text-[11px] text-gray-500">Try real 5 ETB & 10 ETB CBE/Telebirr transactions (Port 5000)</p>
                </div>
              </div>
              <span class="text-xs font-bold text-[#5547E8]">&rarr;</span>
            </a>

            <a href="/health" class="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 hover:border-[#5547E8] hover:bg-[#5547E8]/5 transition group">
              <div class="flex items-center space-x-3">
                <span class="text-xl">💓</span>
                <div>
                  <h4 class="text-xs font-bold text-gray-900 group-hover:text-[#5547E8]">Health Check Endpoint</h4>
                  <p class="text-[11px] text-gray-500">Raw JSON health status and timestamp (/health)</p>
                </div>
              </div>
              <span class="text-xs font-bold text-[#5547E8]">&rarr;</span>
            </a>
          </div>

          <p class="text-[11px] text-center text-gray-400 pt-2 border-t border-gray-100">
            Powered by <strong>EasyPay PVaaS v2.0</strong> &bull; Addis Ababa, Ethiopia
          </p>
        </div>
      </body>
      </html>
    `);
  }

  // Programmatic JSON response
  return res.status(200).json({
    name: 'EasyPay Payment Notification & Verification Engine',
    version: '2.0.0',
    status: 'ONLINE',
    port: 4000,
    documentation: '/api-docs',
    health: '/health',
    apiRoot: '/api/v1',
    merchantDashboard: 'http://localhost:5173',
    ecommerceStore: 'http://localhost:5000',
  });
});

// Health Check
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'EasyPay Payment Notification & Verification Service',
  });
});

// Swagger Interactive API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDefinition));

// Mount API v1 Routes with General Rate Limiting
app.use('/api/v1', generalRateLimiter, routes);

// Global Error Handler
app.use(errorHandler);

export default app;
