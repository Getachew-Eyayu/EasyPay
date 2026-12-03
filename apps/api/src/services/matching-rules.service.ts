import {
  PaymentMatchRuleResult,
  ProviderVerificationResult,
} from '@easypay/shared';

export interface MatchingRuleInput {
  expectedAmount: number;
  expectedCurrency: string;
  paymentRequestCreatedAt: Date;
  paymentRequestExpiresAt: Date;
  configuredReceivingAccounts: Array<{
    accountNumber: string;
    accountName: string;
    accountIdentifier?: string | null;
  }>;
  isTransactionAlreadyUsed: boolean;
  providerResult: ProviderVerificationResult;
}

export class MatchingRulesService {
  /**
   * Deterministically applies verification and matching rules against the provider response.
   */
  evaluate(input: MatchingRuleInput): PaymentMatchRuleResult {
    const {
      expectedAmount,
      expectedCurrency,
      paymentRequestCreatedAt,
      paymentRequestExpiresAt,
      configuredReceivingAccounts,
      isTransactionAlreadyUsed,
      providerResult,
    } = input;

    const notes: string[] = [];

    // 1. Transaction Status Check
    const statusMatched =
      providerResult.success &&
      (providerResult.transactionStatus === 'COMPLETED' ||
        providerResult.transactionStatus === 'SUCCESS' ||
        providerResult.transactionStatus === 'SUCCESSFUL');

    if (!statusMatched) {
      notes.push(
        `Transaction status is ${providerResult.transactionStatus || 'UNKNOWN'} (Expected COMPLETED)`
      );
    }

    // 2. Exact Decimal Amount Check (supports exact match or covered overpayment)
    // Convert to integer cents to avoid floating-point inaccuracies
    const expectedCents = Math.round(expectedAmount * 100);
    const actualCents =
      providerResult.amount !== null
        ? Math.round(providerResult.amount * 100)
        : null;

    const isExactAmount = actualCents !== null && expectedCents === actualCents;
    // Allow covered overpayment (up to 500 ETB) where customer paid at least the full order amount
    const isCoveredOverpayment =
      actualCents !== null &&
      actualCents >= expectedCents &&
      actualCents - expectedCents <= 50000;

    const amountMatched = isExactAmount || isCoveredOverpayment;
    if (!amountMatched) {
      notes.push(
        `Amount mismatch: expected ${expectedAmount} ${expectedCurrency}, retrieved ${providerResult.amount ?? 'N/A'} ${providerResult.currency ?? ''}`
      );
    } else if (isCoveredOverpayment && !isExactAmount) {
      notes.push(
        `Customer overpaid: received ${providerResult.amount} ${expectedCurrency} (expected ${expectedAmount} ${expectedCurrency}). Accepted as covered in full.`
      );
    }

    // Currency check
    const currencyMatched =
      (providerResult.currency || 'ETB').toUpperCase() ===
      expectedCurrency.toUpperCase();
    if (!currencyMatched) {
      notes.push(
        `Currency mismatch: expected ${expectedCurrency}, retrieved ${providerResult.currency}`
      );
    }

    // 3. Receiving Account Check
    let receiverMatched = false;
    let accountMatchMode: 'EXACT' | 'MASKED_SUFFIX' | 'UNVERIFIABLE' = 'UNVERIFIABLE';

    if (configuredReceivingAccounts.length === 0) {
      // Merchant has not configured receiving accounts for this bank
      notes.push('No merchant receiving accounts configured for this provider.');
      accountMatchMode = 'UNVERIFIABLE';
      receiverMatched = false;
    } else {
      const normalizeAccount = (acc: string): string => {
        let clean = acc.replace(/[\s\-\+]/g, '');
        if (clean.startsWith('251') && clean.length === 12) {
          clean = '0' + clean.slice(3);
        }
        return clean;
      };

      if (providerResult.receiverAccount) {
        const actualAccClean = normalizeAccount(providerResult.receiverAccount);

        for (const configured of configuredReceivingAccounts) {
          const configuredAccClean = normalizeAccount(configured.accountNumber);

          if (actualAccClean === configuredAccClean) {
            receiverMatched = true;
            accountMatchMode = 'EXACT';
            break;
          }

          // Support masked bank account suffix match (e.g. 1000****1234 or ***1234)
          if (actualAccClean.includes('*')) {
            const suffix = actualAccClean.split('*').filter(Boolean).pop();
            if (suffix && suffix.length >= 4 && configuredAccClean.endsWith(suffix)) {
              receiverMatched = true;
              accountMatchMode = 'MASKED_SUFFIX';
              break;
            }
          }
        }
      }

      // If receiver account was not matched directly, check if recipient name matches
      if (!receiverMatched && providerResult.receiverName) {
        const actualNameUpper = providerResult.receiverName.toUpperCase();
        for (const configured of configuredReceivingAccounts) {
          const configuredNameUpper = configured.accountName.toUpperCase();
          if (
            actualNameUpper.includes(configuredNameUpper) ||
            configuredNameUpper.includes(actualNameUpper)
          ) {
            receiverMatched = true;
            accountMatchMode = 'EXACT';
            notes.push(`Receiver matched by name: ${providerResult.receiverName}`);
            break;
          }
        }
      }

      if (!receiverMatched) {
        if (!providerResult.receiverAccount) {
          notes.push('Provider receipt data did not expose receiver account number.');
          accountMatchMode = 'UNVERIFIABLE';
        } else {
          notes.push(
            `Receiving account ${providerResult.receiverAccount} does not match any configured merchant account.`
          );
        }
      }
    }

    // 4. Date Freshness & Window Check
    let dateMatched = true;
    let isFresh = true;

    if (providerResult.transactionDate) {
      const txTime = providerResult.transactionDate.getTime();
      // Allow 24 hours grace buffer prior to payment request creation (e.g. customer paid before submitting evidence)
      const allowedStart = paymentRequestCreatedAt.getTime() - 24 * 60 * 60 * 1000;
      // Allow up to 1 hour into future (clock skew)
      const allowedEnd = paymentRequestExpiresAt.getTime() + 60 * 60 * 1000;

      if (txTime < allowedStart) {
        dateMatched = false;
        isFresh = false;
        notes.push('Transaction date is older than allowed creation window.');
      } else if (txTime > allowedEnd) {
        dateMatched = false;
        notes.push('Transaction date is after expiration window.');
      }
    }

    // 5. Uniqueness Check
    if (isTransactionAlreadyUsed) {
      notes.push('Transaction reference has already been used for another payment request.');
    }

    // 6. Final Decision & Confidence Calculation
    let confidenceScore = 0;
    let decision: 'APPROVED' | 'REJECTED' | 'REVIEW_REQUIRED' = 'REJECTED';

    if (isTransactionAlreadyUsed) {
      decision = 'REJECTED';
      confidenceScore = 0;
    } else if (statusMatched && amountMatched && currencyMatched) {
      if (receiverMatched) {
        decision = 'APPROVED';
        confidenceScore = accountMatchMode === 'EXACT' ? 1.0 : 0.95;
      } else if (accountMatchMode === 'UNVERIFIABLE') {
        // If bank does not return receiving account, require review rather than blind approval
        decision = 'REVIEW_REQUIRED';
        confidenceScore = 0.75;
        notes.push('Flagged for manual review: receiver account could not be confirmed by bank.');
      } else {
        decision = 'REJECTED';
        confidenceScore = 0.2;
      }
    } else if (statusMatched && !amountMatched) {
      decision = 'REJECTED';
      confidenceScore = 0.1;
    } else {
      decision = 'REJECTED';
      confidenceScore = 0;
    }

    return {
      amountMatched: amountMatched && currencyMatched,
      receiverMatched,
      dateMatched,
      statusMatched,
      confidenceScore,
      decision,
      ruleDetails: {
        expectedAmount,
        actualAmount: providerResult.amount,
        expectedCurrency,
        actualCurrency: providerResult.currency,
        expectedReceiverAccount: configuredReceivingAccounts[0]?.accountNumber,
        actualReceiverAccount: providerResult.receiverAccount,
        accountMatchMode,
        transactionDate: providerResult.transactionDate
          ? providerResult.transactionDate.toISOString()
          : null,
        isFresh,
        isDuplicate: isTransactionAlreadyUsed,
        notes,
      },
    };
  }
}

export const matchingRulesService = new MatchingRulesService();
