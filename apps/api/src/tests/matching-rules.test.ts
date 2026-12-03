import { matchingRulesService } from '../services/matching-rules.service';
import { ProviderVerificationResult } from '@easypay/shared';

describe('Payment Matching Rules Engine', () => {
  const now = new Date();
  const createdAt = new Date(now.getTime() - 10 * 60 * 1000); // 10 minutes ago
  const expiresAt = new Date(now.getTime() + 48 * 3600 * 1000); // 48 hours later

  const accounts = [
    {
      accountNumber: '1000123456789',
      accountName: 'Addis Ababa University Main',
    },
  ];

  it('should approve transaction when amount, receiver, date, and status match exactly', () => {
    const providerResult: ProviderVerificationResult = {
      success: true,
      provider: 'CBE',
      transactionReference: 'FT24089A123',
      amount: 2000.0,
      currency: 'ETB',
      senderName: 'Almaz Ayana',
      receiverName: 'Addis Ababa University',
      receiverAccount: '1000123456789',
      transactionDate: now,
      transactionStatus: 'COMPLETED',
    };

    const result = matchingRulesService.evaluate({
      expectedAmount: 2000.0,
      expectedCurrency: 'ETB',
      paymentRequestCreatedAt: createdAt,
      paymentRequestExpiresAt: expiresAt,
      configuredReceivingAccounts: accounts,
      isTransactionAlreadyUsed: false,
      providerResult,
    });

    expect(result.decision).toBe('APPROVED');
    expect(result.amountMatched).toBe(true);
    expect(result.receiverMatched).toBe(true);
    expect(result.confidenceScore).toBe(1.0);
  });

  it('should reject when amount has decimal discrepancy', () => {
    const providerResult: ProviderVerificationResult = {
      success: true,
      provider: 'CBE',
      transactionReference: 'FT24089A123',
      amount: 1999.99, // 1 cent difference
      currency: 'ETB',
      senderName: 'Almaz Ayana',
      receiverName: 'Addis Ababa University',
      receiverAccount: '1000123456789',
      transactionDate: now,
      transactionStatus: 'COMPLETED',
    };

    const result = matchingRulesService.evaluate({
      expectedAmount: 2000.0,
      expectedCurrency: 'ETB',
      paymentRequestCreatedAt: createdAt,
      paymentRequestExpiresAt: expiresAt,
      configuredReceivingAccounts: accounts,
      isTransactionAlreadyUsed: false,
      providerResult,
    });

    expect(result.decision).toBe('REJECTED');
    expect(result.amountMatched).toBe(false);
  });

  it('should approve masked bank account when suffix matches merchant account', () => {
    const providerResult: ProviderVerificationResult = {
      success: true,
      provider: 'CBE',
      transactionReference: 'FT24089A123',
      amount: 2000.0,
      currency: 'ETB',
      senderName: 'Almaz Ayana',
      receiverName: 'Addis Ababa University',
      receiverAccount: '1000****6789', // Masked by bank receipt
      transactionDate: now,
      transactionStatus: 'COMPLETED',
    };

    const result = matchingRulesService.evaluate({
      expectedAmount: 2000.0,
      expectedCurrency: 'ETB',
      paymentRequestCreatedAt: createdAt,
      paymentRequestExpiresAt: expiresAt,
      configuredReceivingAccounts: accounts,
      isTransactionAlreadyUsed: false,
      providerResult,
    });

    expect(result.decision).toBe('APPROVED');
    expect(result.receiverMatched).toBe(true);
    expect(result.ruleDetails.accountMatchMode).toBe('MASKED_SUFFIX');
    expect(result.confidenceScore).toBeGreaterThanOrEqual(0.95);
  });

  it('should return REVIEW_REQUIRED when bank receipt does not expose receiving account', () => {
    const providerResult: ProviderVerificationResult = {
      success: true,
      provider: 'AWASH',
      transactionReference: 'AWASH-99120',
      amount: 2000.0,
      currency: 'ETB',
      senderName: null,
      receiverName: null,
      receiverAccount: null, // Bank omitted receiver account
      transactionDate: now,
      transactionStatus: 'COMPLETED',
    };

    const result = matchingRulesService.evaluate({
      expectedAmount: 2000.0,
      expectedCurrency: 'ETB',
      paymentRequestCreatedAt: createdAt,
      paymentRequestExpiresAt: expiresAt,
      configuredReceivingAccounts: accounts,
      isTransactionAlreadyUsed: false,
      providerResult,
    });

    // Per project specification: do NOT blindly mark verified if receiver cannot be confirmed
    expect(result.decision).toBe('REVIEW_REQUIRED');
    expect(result.receiverMatched).toBe(false);
  });

  it('should reject already used transaction reference (duplicate prevention)', () => {
    const providerResult: ProviderVerificationResult = {
      success: true,
      provider: 'CBE',
      transactionReference: 'FT24089A123',
      amount: 2000.0,
      currency: 'ETB',
      senderName: 'Almaz Ayana',
      receiverName: 'Addis Ababa University',
      receiverAccount: '1000123456789',
      transactionDate: now,
      transactionStatus: 'COMPLETED',
    };

    const result = matchingRulesService.evaluate({
      expectedAmount: 2000.0,
      expectedCurrency: 'ETB',
      paymentRequestCreatedAt: createdAt,
      paymentRequestExpiresAt: expiresAt,
      configuredReceivingAccounts: accounts,
      isTransactionAlreadyUsed: true, // Already consumed
      providerResult,
    });

    expect(result.decision).toBe('REJECTED');
    expect(result.confidenceScore).toBe(0);
  });
});
