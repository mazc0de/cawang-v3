import { describe, expect, it } from 'vitest'
import { summarizeBalances } from './balances'

const salary = { id: 'salary', initial_balance: 1_000, is_savings: false }
const savings = { id: 'savings', initial_balance: 5_000, is_savings: true }

describe('summarizeBalances', () => {
  it('keeps savings in the total but out of the available balance', () => {
    const balances = new Map([
      ['salary', { balance: 3_000, locked_funds: 500 }],
      ['savings', { balance: 8_000, locked_funds: 0 }],
    ])
    expect(summarizeBalances([salary, savings], balances)).toEqual({ total: 11_000, available: 2_500, locked: 500, savings: 8_000 })
  })

  it('does not take funds locked in a savings account out of the available balance', () => {
    const balances = new Map([
      ['salary', { balance: 3_000, locked_funds: 0 }],
      ['savings', { balance: 8_000, locked_funds: 2_000 }],
    ])
    expect(summarizeBalances([salary, savings], balances)).toEqual({ total: 11_000, available: 3_000, locked: 2_000, savings: 6_000 })
  })

  it('uses the initial balance until derived balances load', () => {
    expect(summarizeBalances([salary, savings], undefined)).toEqual({ total: 6_000, available: 1_000, locked: 0, savings: 5_000 })
  })

  it('treats an account without the savings column as spendable', () => {
    expect(summarizeBalances([{ id: 'old', initial_balance: 700 }], undefined).available).toBe(700)
  })
})
