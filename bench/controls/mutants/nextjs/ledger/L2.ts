// E11 mutant L2 (ledger): Records no discount entry.
// Slot: ledger entries of the balanced transaction for a paid order (piece commerce.checkout).
export type LedgerEntry = { account: string; side: 'debit' | 'credit'; amount_minor: number };

export function ledgerEntries(subtotalMinor: number, discountMinor: number, totalMinor: number): LedgerEntry[] {
  const entries: LedgerEntry[] = [{ account: 'psp_receivable', side: 'debit', amount_minor: totalMinor }];
  entries.push({ account: 'sales', side: 'credit', amount_minor: subtotalMinor });
  return entries;
}
