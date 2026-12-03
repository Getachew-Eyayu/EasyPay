import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { SUPPORTED_PROVIDERS } from '@easypay/shared';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding EasyPay Payment Verification database...');

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const adminPasswordHash = await bcrypt.hash('Admin123!', 10);

  // 1. Seed Payment Providers
  for (const prov of SUPPORTED_PROVIDERS) {
    await prisma.paymentProvider.upsert({
      where: { code: prov.code },
      update: {
        name: prov.name,
        category: prov.category,
        status: prov.status,
        defaultEndpoint: prov.defaultEndpoint || null,
        verificationMethods: prov.verificationMethods.join(','),
        supportedCurrencies: prov.supportedCurrencies.join(','),
        requiresReceivingAccount: prov.requiresReceivingAccount,
        description: prov.description,
      },
      create: {
        code: prov.code,
        name: prov.name,
        category: prov.category,
        status: prov.status,
        defaultEndpoint: prov.defaultEndpoint || null,
        verificationMethods: prov.verificationMethods.join(','),
        supportedCurrencies: prov.supportedCurrencies.join(','),
        requiresReceivingAccount: prov.requiresReceivingAccount,
        description: prov.description,
      },
    });
  }

  // 2. Create Platform Administrator
  await prisma.user.upsert({
    where: { email: 'admin@easypay.et' },
    update: {},
    create: {
      email: 'admin@easypay.et',
      fullName: 'System Administrator',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  // 3. Create AAU Merchant & Owner
  const merchant = await prisma.merchant.upsert({
    where: { businessEmail: 'finance@aau.edu.et' },
    update: {},
    create: {
      organizationName: 'Addis Ababa University',
      businessEmail: 'finance@aau.edu.et',
      businessPhone: '+251111239700',
      businessCategory: 'Higher Education',
      subscriptionStatus: 'ACTIVE',
      accountStatus: 'ACTIVE',
    },
  });

  const user = await prisma.user.upsert({
    where: { email: 'admin@aau.edu.et' },
    update: {},
    create: {
      email: 'admin@aau.edu.et',
      fullName: 'Dr. Bekele Tessema',
      passwordHash,
      role: 'MERCHANT_OWNER',
    },
  });

  await prisma.merchantMember.upsert({
    where: {
      merchantId_userId: {
        merchantId: merchant.id,
        userId: user.id,
      },
    },
    update: {},
    create: {
      merchantId: merchant.id,
      userId: user.id,
      role: 'OWNER',
    },
  });

  // 4. Create Merchant Receiving Accounts
  const receivingAccounts = [
    {
      providerCode: 'CBE',
      accountName: 'AAU Revenue Collection (CBE)',
      accountNumber: '1000123456789',
      isDefault: true,
    },
    {
      providerCode: 'BOA',
      accountName: 'AAU Abyssinia Student Fees',
      accountNumber: '1029384756',
      isDefault: true,
    },
    {
      providerCode: 'TELEBIRR',
      accountName: 'AAU Telebirr Merchant Till',
      accountNumber: '127000123',
      accountIdentifier: 'AAU_REGISTRAR',
      isDefault: true,
    },
    {
      providerCode: 'DASHEN',
      accountName: 'AAU Dashen Collection',
      accountNumber: '5123984712',
      isDefault: true,
    },
    {
      providerCode: 'AWASH',
      accountName: 'AAU Awash Account',
      accountNumber: '01320491823900',
      isDefault: true,
    },
  ];

  for (const acc of receivingAccounts) {
    const existing = await prisma.merchantReceivingAccount.findFirst({
      where: {
        merchantId: merchant.id,
        providerCode: acc.providerCode,
        accountNumber: acc.accountNumber,
      },
    });

    if (!existing) {
      await prisma.merchantReceivingAccount.create({
        data: {
          merchantId: merchant.id,
          providerCode: acc.providerCode,
          accountName: acc.accountName,
          accountNumber: acc.accountNumber,
          accountIdentifier: acc.accountIdentifier,
          isDefault: acc.isDefault,
        },
      });
    }
  }

  // 5. Create API Keys (Test and Live)
  const testKey = 'ep_test_8a7d6e5c4b3a2190fedcba98';
  const testKeyHash = crypto.createHash('sha256').update(testKey).digest('hex');

  await prisma.apiKey.upsert({
    where: { keyHash: testKeyHash },
    update: {},
    create: {
      merchantId: merchant.id,
      name: 'Default Test Key',
      keyPrefix: 'ep_test_8a7d',
      keyHash: testKeyHash,
      environment: 'SANDBOX',
    },
  });

  const liveKey = 'ep_live_9f8e7d6c5b4a3210abcdef01';
  const liveKeyHash = crypto.createHash('sha256').update(liveKey).digest('hex');

  await prisma.apiKey.upsert({
    where: { keyHash: liveKeyHash },
    update: {},
    create: {
      merchantId: merchant.id,
      name: 'Production Live Key',
      keyPrefix: 'ep_live_9f8e',
      keyHash: liveKeyHash,
      environment: 'PRODUCTION',
    },
  });

  // 6. Create Payment Requests
  const expiresAt = new Date(Date.now() + 48 * 3600 * 1000);

  const pr1 = await prisma.paymentRequest.upsert({
    where: {
      merchantId_reference: {
        merchantId: merchant.id,
        reference: 'AAU-STUDENT-2026001',
      },
    },
    update: {},
    create: {
      merchantId: merchant.id,
      reference: 'AAU-STUDENT-2026001',
      amount: new Prisma.Decimal(2000.0),
      currency: 'ETB',
      description: 'Course registration fee for 2nd semester',
      customerReference: 'STUDENT-001',
      metadata: JSON.stringify({
        student_name: 'Almaz Ayana',
        department: 'Software Engineering',
      }),
      status: 'PENDING',
      expiresAt,
    },
  });

  const pr2 = await prisma.paymentRequest.upsert({
    where: {
      merchantId_reference: {
        merchantId: merchant.id,
        reference: 'AAU-DORM-2026045',
      },
    },
    update: {},
    create: {
      merchantId: merchant.id,
      reference: 'AAU-DORM-2026045',
      amount: new Prisma.Decimal(1500.0),
      currency: 'ETB',
      description: 'Campus Dormitory Fee',
      customerReference: 'STUDENT-045',
      metadata: JSON.stringify({ student_name: 'Dawit Kebede', block: 'B-14' }),
      status: 'PENDING',
      expiresAt,
    },
  });

  // 7. Seed an initial verified transaction & verification
  const sampleRef = 'FT24089A123';
  const tx = await prisma.transaction.upsert({
    where: {
      providerCode_normalizedReference: {
        providerCode: 'CBE',
        normalizedReference: sampleRef,
      },
    },
    update: {},
    create: {
      merchantId: merchant.id,
      providerCode: 'CBE',
      transactionReference: sampleRef,
      normalizedReference: sampleRef,
      amount: new Prisma.Decimal(2000.0),
      currency: 'ETB',
      senderName: 'Almaz Ayana',
      receiverName: 'Addis Ababa University',
      receiverAccount: '1000123456789',
      transactionDate: new Date(),
      transactionStatus: 'COMPLETED',
      isUsed: true,
      paymentRequestId: pr1.id,
    },
  });

  await prisma.paymentVerification.create({
    data: {
      merchantId: merchant.id,
      paymentRequestId: pr1.id,
      providerCode: 'CBE',
      evidenceType: 'TRANSACTION_REFERENCE',
      evidenceValue: sampleRef,
      status: 'VERIFIED',
      transactionId: tx.id,
      verifiedAt: new Date(),
      ruleResults: JSON.stringify({
        amountMatched: true,
        receiverMatched: true,
        dateMatched: true,
        statusMatched: true,
        confidenceScore: 1.0,
        decision: 'APPROVED',
      }),
    },
  });

  await prisma.paymentRequest.update({
    where: { id: pr1.id },
    data: {
      status: 'VERIFIED',
      matchedTransactionId: tx.id,
      matchedAt: new Date(),
    },
  });

  // 8. Create Webhook Endpoint
  await prisma.webhookEndpoint.upsert({
    where: { id: 'ep_wh_aau_mock' },
    update: {},
    create: {
      id: 'ep_wh_aau_mock',
      merchantId: merchant.id,
      url: 'https://university.aau.edu.et/api/webhooks/easypay',
      description: 'AAU Student Information System Webhook',
      events: 'payment.verified,payment.review_required,payment.failed',
      secret: 'whsec_aau_production_webhook_secret_key',
      isActive: true,
    },
  });

  console.log('Seed completed successfully!');
  console.log('Merchant Account: admin@aau.edu.et / Password123!');
  console.log('Admin Account: admin@easypay.et / Admin123!');
  console.log('Test API Key: ep_test_8a7d6e5c4b3a2190fedcba98');
  console.log('Live API Key: ep_live_9f8e7d6c5b4a3210abcdef01');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
