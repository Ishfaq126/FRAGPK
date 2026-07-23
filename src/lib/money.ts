/**
 * All PKR amounts in this app are whole-rupee integers (no paisa/decimals) —
 * stored as Prisma `Int` everywhere (Wallet.realBalance, Transaction.amount,
 * Match.entryFeePerPlayer, TdmChallenge.wagerAmount, etc). This sidesteps
 * float rounding entirely since PKR has no practically-used subunit.
 */

export function formatPKR(amount: number): string {
  return `Rs ${amount.toLocaleString("en-PK")}`;
}

export const WITHDRAWAL_KYC_THRESHOLD = 1000;
