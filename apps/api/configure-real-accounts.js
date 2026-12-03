const { PrismaClient } = require('@prisma/client');
require('dotenv').config({ path: __dirname + '/.env' });

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL || 'postgresql://postgres:432243ab@localhost:5432/easypay?schema=public'
    }
  }
});

async function main() {
  console.log('--- Configuring Real Accounts for Getachew ---');

  const merchants = await prisma.merchant.findMany();
  console.log(`Found ${merchants.length} merchant(s)`);

  for (const merchant of merchants) {
    console.log(`Configuring merchant: ${merchant.organizationName} (${merchant.id})`);

    // 1. CBE: 1000374062647 (Getachew)
    const existingCbe = await prisma.merchantReceivingAccount.findFirst({
      where: { merchantId: merchant.id, providerCode: 'CBE' },
    });

    if (existingCbe) {
      await prisma.merchantReceivingAccount.update({
        where: { id: existingCbe.id },
        data: {
          accountNumber: '1000374062647',
          accountName: 'Getachew',
          accountIdentifier: '1000374062647',
          isActive: true,
          isDefault: true,
        },
      });
      console.log('Updated CBE account -> 1000374062647 (Getachew)');
    } else {
      await prisma.merchantReceivingAccount.create({
        data: {
          merchantId: merchant.id,
          providerCode: 'CBE',
          accountNumber: '1000374062647',
          accountName: 'Getachew',
          accountIdentifier: '1000374062647',
          isActive: true,
          isDefault: true,
        },
      });
      console.log('Created CBE account -> 1000374062647 (Getachew)');
    }

    // 2. Telebirr: 0980542838 (Getachew)
    const existingTelebirr = await prisma.merchantReceivingAccount.findFirst({
      where: { merchantId: merchant.id, providerCode: 'TELEBIRR' },
    });

    if (existingTelebirr) {
      await prisma.merchantReceivingAccount.update({
        where: { id: existingTelebirr.id },
        data: {
          accountNumber: '0980542838',
          accountName: 'Getachew',
          accountIdentifier: '+251980542838',
          isActive: true,
          isDefault: true,
        },
      });
      console.log('Updated Telebirr account -> 0980542838 (Getachew)');
    } else {
      await prisma.merchantReceivingAccount.create({
        data: {
          merchantId: merchant.id,
          providerCode: 'TELEBIRR',
          accountNumber: '0980542838',
          accountName: 'Getachew',
          accountIdentifier: '+251980542838',
          isActive: true,
          isDefault: true,
        },
      });
      console.log('Created Telebirr account -> 0980542838 (Getachew)');
    }

    // 3. Telebirr national/international variant: 251980542838
    const intlTelebirr = await prisma.merchantReceivingAccount.findFirst({
      where: { merchantId: merchant.id, providerCode: 'TELEBIRR', accountNumber: '251980542838' },
    });
    if (!intlTelebirr) {
      await prisma.merchantReceivingAccount.create({
        data: {
          merchantId: merchant.id,
          providerCode: 'TELEBIRR',
          accountNumber: '251980542838',
          accountName: 'Getachew',
          accountIdentifier: '+251980542838',
          isActive: true,
          isDefault: false,
        },
      });
      console.log('Added 251980542838 alias for Telebirr');
    }

    // 4. Update Merchant & Checkout Configuration
    await prisma.merchant.update({
      where: { id: merchant.id },
      data: {
        organizationName: 'Getachew Commercial & Tech Enterprise',
        businessPhone: '+251980542838',
        businessEmail: 'getachew@easypay.et',
      },
    });

    await prisma.checkoutConfiguration.upsert({
      where: { merchantId: merchant.id },
      update: {
        organizationName: 'Getachew Commercial & Tech Enterprise',
        supportEmail: 'getachew@easypay.et',
        supportPhone: '+251980542838',
        brandColor: '#5547E8',
      },
      create: {
        merchantId: merchant.id,
        organizationName: 'Getachew Commercial & Tech Enterprise',
        supportEmail: 'getachew@easypay.et',
        supportPhone: '+251980542838',
        brandColor: '#5547E8',
      },
    });
  }

  console.log('SUCCESS: Real Accounts and Merchant Branding Configured!');
}

main()
  .catch((err) => {
    console.error('Error configuring accounts:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
