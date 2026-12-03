const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.STORE_PORT || (process.env.PORT && process.env.PORT !== '4000' ? process.env.PORT : 5000);
const EASYPAY_API_URL = process.env.EASYPAY_API_URL || 'http://localhost:4000/api/v1';
const EASYPAY_API_KEY = process.env.EASYPAY_API_KEY || 'ep_test_8a7d6e5c4b3a2190fedcba98';
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'whsec_sheger_market_demo_secret_key';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Serve EasyPay Hosted Checkout static bundle when accessed through tunnels/ngrok
const WEB_DIST = path.join(__dirname, '../web/dist');
if (fs.existsSync(WEB_DIST)) {
  app.use('/assets', express.static(path.join(WEB_DIST, 'assets')));
  app.get('/pay/*', (_req, res) => {
    res.sendFile(path.join(WEB_DIST, 'index.html'));
  });
  app.get('/checkout/*', (_req, res) => {
    res.sendFile(path.join(WEB_DIST, 'index.html'));
  });
}

// Transparently proxy /api/v1 to local EasyPay API engine (port 4000) for hosted checkout on remote devices/ngrok
app.use('/api/v1', async (req, res) => {
  try {
    const targetUrl = `${EASYPAY_API_URL}${req.url}`;
    const headers = { ...req.headers };
    delete headers.host;

    const options = {
      method: req.method,
      headers: { ...headers },
    };

    if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body && Object.keys(req.body).length > 0) {
      options.body = JSON.stringify(req.body);
      options.headers['content-type'] = 'application/json';
    }

    const response = await fetch(targetUrl, options);
    const text = await response.text();
    res.status(response.status);
    const contentType = response.headers.get('content-type');
    if (contentType) res.setHeader('content-type', contentType);
    return res.send(text);
  } catch (err) {
    console.error('[EasyPay Proxy Error]:', err.message);
    return res.status(502).json({
      success: false,
      error: 'EasyPay API engine on port 4000 is unreachable. Ensure "npm run dev:api" is running.',
    });
  }
});

// Persistent Order Store on Disk
const DATA_DIR = path.join(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadOrders() {
  const map = new Map();
  try {
    if (fs.existsSync(ORDERS_FILE)) {
      const data = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
      for (const [k, v] of Object.entries(data)) {
        map.set(k, v);
      }
    }
  } catch (e) {
    console.error('Error loading orders from disk:', e);
  }
  return map;
}

function saveOrders(map) {
  try {
    const obj = {};
    for (const [k, v] of map.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch (e) {
    console.error('Error saving orders to disk:', e);
  }
}

const orders = loadOrders();

// Real Product Catalog (Strictly between 10 ETB and 200 ETB)
const PRODUCTS = [
  {
    id: 'prod-airtime-10',
    name: 'Mobile Airtime & Top-up (10 ETB)',
    category: 'Vouchers & Airtime',
    price: 10,
    currency: 'ETB',
    description: 'Instant 10 Birr mobile top-up voucher. Ideal for fast payment testing.',
    image: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=600&q=80',
    tag: '⚡ 10 ETB Instant',
    stock: 999,
  },
  {
    id: 'prod-sini-35',
    name: 'Habesha Cultural Ceramic Coffee Cup (Sini)',
    category: 'Cultural Crafts',
    price: 35,
    currency: 'ETB',
    description: 'Traditional handcrafted ceramic coffee cup with classic Ethiopian Tibeb trim.',
    image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80',
    tag: 'Handcrafted',
    stock: 80,
  },
  {
    id: 'prod-berbere-50',
    name: 'Organic Addis Berbere Spice Pack (100g)',
    category: 'Spices & Gourmet',
    price: 50,
    currency: 'ETB',
    description: 'Sun-dried Ethiopian red chili spice blend crafted with garlic, ginger, and rue seed.',
    image: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=600&q=80',
    tag: '100% Organic',
    stock: 120,
  },
  {
    id: 'prod-coffee-75',
    name: 'Yirgacheffe Specialty Coffee Beans (150g)',
    category: 'Coffee & Beverages',
    price: 75,
    currency: 'ETB',
    description: 'Freshly roasted single-origin Ethiopian arabica beans with jasmine and citrus notes.',
    image: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=600&q=80',
    tag: 'Fresh Roast',
    stock: 65,
  },
  {
    id: 'prod-keychain-90',
    name: 'Addis Genuine Leather Pocket Keychain',
    category: 'Accessories & Leather',
    price: 90,
    currency: 'ETB',
    description: 'Handmade full-grain Ethiopian leather keychain with brass key-ring hardware.',
    image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=600&q=80',
    tag: 'Pure Leather',
    stock: 50,
  },
  {
    id: 'prod-honey-120',
    name: 'Keffa Raw Forest Honey Jar (250g)',
    category: 'Spices & Gourmet',
    price: 120,
    currency: 'ETB',
    description: 'Pure raw white wildflower honey harvested sustainably from natural biosphere hives.',
    image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80',
    tag: 'Natural',
    stock: 45,
  },
  {
    id: 'prod-incense-150',
    name: 'Natural Frankincense Pack (Tigrigna Etan 200g)',
    category: 'Cultural Crafts',
    price: 150,
    currency: 'ETB',
    description: 'Aromatic pure frankincense resin for traditional Ethiopian coffee ceremonies.',
    image: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=600&q=80',
    tag: 'Ceremony Special',
    stock: 70,
  },
  {
    id: 'prod-mat-200',
    name: 'Handwoven Habesha Table Mat (Mesob Style)',
    category: 'Cultural Crafts',
    price: 200,
    currency: 'ETB',
    description: 'Traditional colorful handwoven straw dining mat crafted by local artisans.',
    image: 'https://images.unsplash.com/photo-1596783074918-c84cb06531ca?auto=format&fit=crop&w=600&q=80',
    tag: 'Artisan Made',
    stock: 30,
  },
];

// Helper: Calculate HMAC-SHA256 signature for EasyPay webhooks
function verifyWebhookSignature(payloadString, secret, timestamp, receivedSignature) {
  try {
    if (!timestamp || !receivedSignature) return false;
    const tsNum = parseInt(timestamp, 10);
    if (isNaN(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
      return false;
    }
    const computed = crypto
      .createHmac('sha256', secret)
      .update(`${tsNum}.${payloadString}`)
      .digest('hex');
    if (computed.length !== receivedSignature.length) return false;
    return crypto.timingSafeEqual(
      Buffer.from(computed, 'utf-8'),
      Buffer.from(receivedSignature, 'utf-8')
    );
  } catch (err) {
    return false;
  }
}

// 1. Get Products
app.get('/api/products', (_req, res) => {
  res.json({ success: true, data: PRODUCTS });
});

// 2. Get Single Order
app.get('/api/orders/:orderId', (req, res) => {
  const order = orders.get(req.params.orderId);
  if (!order) {
    return res.status(404).json({ success: false, error: 'Order not found' });
  }
  res.json({ success: true, data: order });
});

// 3. Create Order & Generate EasyPay Hosted Checkout Session
app.post('/api/create-order', async (req, res) => {
  try {
    const { items, customer, deliveryAddress, notes } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'Shopping cart is empty.' });
    }

    if (!customer?.name || !customer?.phone) {
      return res.status(400).json({ success: false, error: 'Customer name and phone number are required.' });
    }

    if (!deliveryAddress || typeof deliveryAddress !== 'string' || deliveryAddress.trim().length < 3) {
      return res.status(400).json({ success: false, error: 'Delivery address is required. Please provide your address in Addis Ababa.' });
    }

    // Calculate verified total from backend product prices (never trust frontend totals)
    let totalAmount = 0;
    const orderItems = [];

    for (const item of items) {
      const product = PRODUCTS.find((p) => p.id === item.productId);
      if (product) {
        const qty = Math.max(1, parseInt(item.quantity || 1, 10));
        const itemTotal = product.price * qty;
        totalAmount += itemTotal;
        orderItems.push({
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity: qty,
          total: itemTotal,
        });
      }
    }

    const deliveryFee = 0; // Free ordering & delivery fee
    const grandTotal = totalAmount;

    const orderId = `ORD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    console.log(`[Sheger Market] Creating EasyPay Payment Request for Order ${orderId}: ${grandTotal} ETB`);

    // Step A: Call EasyPay to create Payment Request
    const prResponse = await fetch(`${EASYPAY_API_URL}/payment-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': EASYPAY_API_KEY,
      },
      body: JSON.stringify({
        externalId: orderId,
        reference: orderId,
        amount: grandTotal,
        currency: 'ETB',
        description: `Sheger Market Order ${orderId} (${orderItems.length} items)`,
        customerReference: `${customer.name} - ${customer.phone}`,
        metadata: {
          orderId,
          customerName: customer.name,
          customerPhone: customer.phone,
          deliveryAddress: deliveryAddress || 'Addis Ababa',
        },
      }),
    });

    const prData = await prResponse.json();
    if (!prResponse.ok || !prData.success) {
      console.error('[EasyPay PR Error]:', prData);
      throw new Error(prData.error?.message || 'Failed to create payment request on EasyPay.');
    }

    const paymentRequestId = prData.paymentRequestId || prData.data?.id;

    // Determine public URL dynamically from incoming request (supports ngrok and custom domains seamlessly)
    const forwardedHost = req.headers['x-forwarded-host'] || req.headers.host;
    const forwardedProto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
    const publicOrigin = `${forwardedProto}://${forwardedHost}`;

    // Step B: Call EasyPay to create Hosted Checkout Session
    const returnUrl = `${publicOrigin}/order-success.html?orderId=${orderId}`;
    const cancelUrl = `${publicOrigin}/?cancelled=true`;

    const sessionResponse = await fetch(`${EASYPAY_API_URL}/checkout/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': EASYPAY_API_KEY,
      },
      body: JSON.stringify({
        paymentRequestId,
        returnUrl,
        cancelUrl,
      }),
    });

    const sessionData = await sessionResponse.json();
    if (!sessionResponse.ok || !sessionData.success) {
      console.error('[EasyPay Session Error]:', sessionData);
      throw new Error(sessionData.error?.message || 'Failed to generate checkout session.');
    }

    const { checkoutSessionId, status: sessionStatus } = sessionData;
    // Route customer through current public origin so remote devices/friends never get stranded on localhost
    const checkoutUrl = `${publicOrigin}/pay/${checkoutSessionId}`;

    // Save order in persistent store
    const orderRecord = {
      orderId,
      customer,
      deliveryAddress,
      notes,
      items: orderItems,
      subtotal: totalAmount,
      deliveryFee,
      total: grandTotal,
      currency: 'ETB',
      status: 'AWAITING_PAYMENT',
      paymentRequestId,
      checkoutSessionId,
      checkoutUrl,
      createdAt: new Date().toISOString(),
      paidAt: null,
      verificationDetails: null,
    };

    orders.set(orderId, orderRecord);
    saveOrders(orders);

    console.log(`[Sheger Market] Order ${orderId} linked to Checkout Session ${checkoutSessionId}`);

    return res.status(201).json({
      success: true,
      orderId,
      total: grandTotal,
      currency: 'ETB',
      checkoutSessionId,
      checkoutUrl,
      status: 'AWAITING_PAYMENT',
    });
  } catch (err) {
    console.error('[Order Creation Error]:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Error creating checkout order.',
    });
  }
});

// 4. Verify Payment Status from EasyPay
app.get('/api/check-payment/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = orders.get(orderId);

    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    if (order.status === 'PAID') {
      return res.json({ success: true, data: order });
    }

    // Query EasyPay status endpoint
    const statusUrl = `${EASYPAY_API_URL}/checkout/sessions/${order.checkoutSessionId}/status`;
    const checkResponse = await fetch(statusUrl);
    const checkData = await checkResponse.json();

    if (checkResponse.ok && checkData.success) {
      const epStatus = checkData.data?.status;

      if (epStatus === 'VERIFIED') {
        order.status = 'PAID';
        order.paidAt = checkData.data.completedAt || new Date().toISOString();
        order.fulfillmentStatus = 'DELIVERED';
        if (!order.digitalVoucher) {
          order.digitalVoucher = `ET-VCH-${Math.floor(1000000000 + Math.random() * 9000000000)}`;
        }
        order.verificationDetails = checkData.data.verificationResult;
        orders.set(orderId, order);
        saveOrders(orders);
      } else if (epStatus === 'CANCELLED') {
        order.status = 'CANCELLED';
        orders.set(orderId, order);
        saveOrders(orders);
      }
    }

    return res.json({ success: true, data: order });
  } catch (err) {
    console.error('[Check Payment Error]:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 5. EasyPay Webhook Receiver (HMAC-SHA256 Signed)
app.post('/api/webhook', (req, res) => {
  try {
    const signature = req.headers['x-easypay-signature'];
    const timestamp = req.headers['x-easypay-timestamp'];
    const eventId = req.headers['x-easypay-event-id'];
    const payloadString = JSON.stringify(req.body);

    console.log(`[Sheger Market Webhook Received] Event: ${req.body.event}, ID: ${eventId}`);

    // Verify HMAC-SHA256 signature if secret configured
    if (WEBHOOK_SECRET) {
      const isValid = verifyWebhookSignature(payloadString, WEBHOOK_SECRET, timestamp, signature);
      if (!isValid) {
        console.warn('[Webhook Warning]: Invalid HMAC-SHA256 signature or expired timestamp rejected.');
        return res.status(401).json({ error: 'Invalid webhook signature or expired timestamp' });
      }
    }

    const { event, paymentRequestId, externalId, transactionReference, provider, verifiedAmount, status } = req.body;

    // Match order by externalId (orderId) or paymentRequestId
    let targetOrder = null;
    for (const order of orders.values()) {
      if (order.orderId === externalId || order.paymentRequestId === paymentRequestId) {
        targetOrder = order;
        break;
      }
    }

    if (targetOrder) {
      if (event === 'payment.verified' || status === 'VERIFIED') {
        targetOrder.status = 'PAID';
        targetOrder.paidAt = new Date().toISOString();
        targetOrder.fulfillmentStatus = 'DELIVERED';
        if (!targetOrder.digitalVoucher) {
          targetOrder.digitalVoucher = `ET-VCH-${Math.floor(1000000000 + Math.random() * 9000000000)}`;
        }
        targetOrder.verificationDetails = {
          provider,
          transactionReference,
          verifiedAmount,
        };
        orders.set(targetOrder.orderId, targetOrder);
        saveOrders(orders);
        console.log(`[Sheger Market] Order ${targetOrder.orderId} marked as PAID & DELIVERED to customer via Webhook!`);
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    console.error('[Webhook Error]:', err);
    return res.status(500).json({ error: 'Webhook processing error' });
  }
});

// Catch-all for storefront pages
app.get('*', (req, res) => {
  if (req.path.startsWith('/order-success')) {
    return res.sendFile(path.join(__dirname, 'public', 'order-success.html'));
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🛍️  Sheger Market (E-Commerce Store Demo) Running!`);
  console.log(`🌐 Store URL: http://localhost:${PORT}`);
  console.log(`💳 Integrated with EasyPay Hosted Checkout`);
  console.log(`=======================================================`);
});
