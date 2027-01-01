import type { SafePay, Transaction } from './database'

type Move = Pick<Transaction, 'type' | 'amount' | 'account_id' | 'to_account_id'>

/** Money moved into savings Accounts by these Transactions, less what was moved back out. */
export function netSaved(transactions: Move[], savingsIds: ReadonlySet<string>): number {
  return transactions.reduce((sum, row) => {
    if (row.type !== 'transfer') return sum
    const into = savingsIds.has(row.to_account_id ?? '') ? row.amount : 0
    const outOf = savingsIds.has(row.account_id) ? row.amount : 0
    return sum + into - outOf
  }, 0)
}

/** Money pending Safe-Pays hold for savings Accounts: set aside, not saved yet. */
export function reservedForSavings(
  safePays: Array<Pick<SafePay, 'status' | 'amount' | 'account_id' | 'to_account_id'>>,
  savingsIds: ReadonlySet<string>,
): number {
  return safePays
    .filter((item) => item.status === 'pending' && savingsIds.has(item.to_account_id ?? '') && !savingsIds.has(item.account_id))
    .reduce((sum, item) => sum + item.amount, 0)
}
