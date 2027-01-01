import { describe, expect, it } from 'vitest'
import { netSaved, reservedForSavings } from './savings'

const savings = new Set(['savings', 'deposit'])
const transfer = (account_id: string, to_account_id: string, amount: number) => ({ type: 'transfer' as const, account_id, to_account_id, amount })

describe('netSaved', () => {
  it('adds transfers into savings and ignores everything else', () => {
    const rows = [
      transfer('salary', 'savings', 500),
      transfer('salary', 'deposit', 200),
      transfer('salary', 'wallet', 900),
      { type: 'expense' as const, account_id: 'salary', to_account_id: null, amount: 50 },
      { type: 'income' as const, account_id: 'savings', to_account_id: null, amount: 10 },
    ]
    expect(netSaved(rows, savings)).toBe(700)
  })

  it('takes money moved back out off the total', () => {
    expect(netSaved([transfer('salary', 'savings', 500), transfer('savings', 'salary', 500)], savings)).toBe(0)
  })

  it('does not count moving money between savings accounts', () => {
    expect(netSaved([transfer('savings', 'deposit', 300)], savings)).toBe(0)
  })
})

describe('reservedForSavings', () => {
  it('counts only pending Safe-Pays headed for savings', () => {
    const item = { status: 'pending' as const, account_id: 'salary', to_account_id: 'savings', amount: 500 }
    const rows = [item, { ...item, status: 'settled' as const }, { ...item, to_account_id: null }, { ...item, to_account_id: 'wallet' }]
    expect(reservedForSavings(rows, savings)).toBe(500)
  })
})
