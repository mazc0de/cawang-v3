import type { Account, AccountBalance } from './database'

export interface BalanceSummary {
  total: number
  /** Free to spend: savings Accounts are left out. */
  available: number
  locked: number
  /** Unlocked money in savings Accounts, so total = available + locked + savings. */
  savings: number
}

/** Adds up the given Accounts; one without a derived balance yet counts its Initial Balance. */
export function summarizeBalances(
  accounts: Array<Pick<Account, 'id' | 'initial_balance' | 'is_savings'>>,
  balances: ReadonlyMap<string, Pick<AccountBalance, 'balance' | 'locked_funds'>> | undefined,
): BalanceSummary {
  const summary: BalanceSummary = { total: 0, available: 0, locked: 0, savings: 0 }
  for (const account of accounts) {
    const row = balances?.get(account.id)
    const balance = row?.balance ?? account.initial_balance
    const locked = row?.locked_funds ?? 0
    summary.total += balance
    summary.locked += locked
    summary[account.is_savings ? 'savings' : 'available'] += balance - locked
  }
  return summary
}
