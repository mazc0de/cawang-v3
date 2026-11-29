import { describe, expect, it } from 'vitest'
import { parseQuickEntry, type QuickEntryContext } from './quick-entry'

const context: QuickEntryContext = {
  categories: [
    { id: 'food', name: 'Makan & Minum', type: 'expense' },
    { id: 'transport', name: 'Transportasi', type: 'expense' },
    { id: 'bills', name: 'Tagihan', type: 'expense' },
    { id: 'other-out', name: 'Lainnya', type: 'expense' },
    { id: 'salary', name: 'Gaji', type: 'income' },
    { id: 'bonus', name: 'Bonus', type: 'income' },
    { id: 'other-in', name: 'Lainnya', type: 'income' },
  ],
  accounts: [
    { id: 'cash', name: 'Tunai' },
    { id: 'bca', name: 'BCA' },
    { id: 'gopay', name: 'GoPay' },
  ],
  today: '2026-11-29',
  defaultDate: '2026-11-29',
  defaultAccountId: 'cash',
}

const one = (text: string) => parseQuickEntry(text, context)[0]

describe('parseQuickEntry', () => {
  it('reads note, amount, category, account and date from one line', () => {
    expect(one('kopi susu 25rb #makan @gopay kemarin')).toEqual({
      line: 1,
      source: 'kopi susu 25rb #makan @gopay kemarin',
      note: 'Kopi susu',
      amount: 25_000,
      date: '2026-11-28',
      type: 'expense',
      categoryId: 'food',
      categoryQuery: 'makan',
      accountId: 'gopay',
      accountQuery: 'gopay',
    })
  })

  it('makes one row per non-empty line and keeps line numbers', () => {
    const rows = parseQuickEntry('kopi 25rb #makan\n\n  \nbensin 50rb #transport', context)
    expect(rows.map((row) => [row.line, row.note])).toEqual([
      [1, 'Kopi'],
      [4, 'Bensin'],
    ])
  })

  it('falls back to the default date and account', () => {
    const row = one('parkir 2000 #transport')
    expect(row.date).toBe('2026-11-29')
    expect(row.accountId).toBe('cash')
    expect(row.accountQuery).toBeNull()
  })

  describe('amount', () => {
    it.each([
      ['25000', 25_000],
      ['25.000', 25_000],
      ['25,000', 25_000],
      ['1.250.000', 1_250_000],
      ['12.500,00', 12_500],
      ['25rb', 25_000],
      ['25k', 25_000],
      ['25 rb', 25_000],
      ['25ribu', 25_000],
      ['1,5jt', 1_500_000],
      ['1.5jt', 1_500_000],
      ['2 juta', 2_000_000],
      ['Rp25.000', 25_000],
      ['Rp 25.000', 25_000],
      ['rp.15000', 15_000],
    ])('reads %s', (text, amount) => {
      expect(one(`jajan ${text}`).amount).toBe(amount)
    })

    it('prefers a figure with a suffix or Rp over a bare number', () => {
      const row = one('beli 2 kopi 30rb')
      expect(row.amount).toBe(30_000)
      expect(row.note).toBe('Beli 2 kopi')
    })

    it('takes the last bare number when none has a suffix', () => {
      expect(one('beli 2 kopi 30000').amount).toBe(30_000)
    })

    it('is null when the line has none', () => {
      expect(one('nasi padang #makan').amount).toBeNull()
    })

    it('makes a "+" amount Income', () => {
      const row = one('jual barang +150rb #lainnya')
      expect(row.type).toBe('income')
      expect(row.categoryId).toBe('other-in')
      expect(one('jual barang + 150rb').type).toBe('income')
    })
  })

  describe('category', () => {
    it('matches a prefix and ignores case and punctuation', () => {
      expect(one('x 1rb #MAKAN-minum').categoryId).toBe('food')
      expect(one('x 1rb #trans').categoryId).toBe('transport')
    })

    it('takes its type from the Category', () => {
      const row = one('gaji 8,5jt #gaji @bca')
      expect(row.type).toBe('income')
      expect(row.amount).toBe(8_500_000)
    })

    it('prefers Expense when a name exists as both types', () => {
      expect(one('x 1rb #lainnya').categoryId).toBe('other-out')
    })

    it('leaves the category empty when nothing or more than one matches', () => {
      expect(one('x 1rb #liburan')).toMatchObject({ categoryId: '', categoryQuery: 'liburan' })
      expect(one('x 1rb #a').categoryId).toBe('')
    })

    it('guesses from a word of the note when no "#" is typed', () => {
      expect(one('gaji 8jt').categoryId).toBe('salary')
      expect(one('makan siang 30rb').categoryId).toBe('food')
      expect(one('tagihan listrik 300rb').categoryId).toBe('bills')
      expect(one('kopi 20rb').categoryId).toBe('')
    })
  })

  describe('account', () => {
    it('is empty when the typed one does not match', () => {
      expect(one('x 1rb @mandiri')).toMatchObject({ accountId: '', accountQuery: 'mandiri' })
    })

    it('matches a prefix', () => {
      expect(one('x 1rb @go').accountId).toBe('gopay')
    })
  })

  describe('date', () => {
    it.each([
      ['hari ini', '2026-11-29'],
      ['today', '2026-11-29'],
      ['kemarin', '2026-11-28'],
      ['kmrn', '2026-11-28'],
      ['kemarin lusa', '2026-11-27'],
      ['tgl 25', '2026-11-25'],
      ['tgl5', '2026-11-05'],
      ['25/11', '2026-11-25'],
      ['25-11', '2026-11-25'],
      ['25/11/2026', '2026-11-25'],
      ['1/3/25', '2025-03-01'],
      ['2026-10-01', '2026-10-01'],
      ['25 nov', '2026-11-25'],
      ['3 Agustus', '2026-08-03'],
      ['3 agustus 2025', '2025-08-03'],
    ])('reads %s', (text, date) => {
      const row = one(`kopi 25rb ${text}`)
      expect(row.date).toBe(date)
      expect(row.note).toBe('Kopi')
    })

    it('never lands in the future without a year', () => {
      expect(one('x 1rb 25/12').date).toBe('2025-12-25')
      expect(one('x 1rb tgl 30').date).toBe('2026-10-30')
      expect(one('x 1rb tgl 31').date).toBe('2026-10-31')
    })

    it('ignores impossible dates and keeps them in the note', () => {
      const row = one('x 1rb 31/02/2026')
      expect(row.date).toBe('2026-11-29')
      expect(row.note).toBe('X 31/02/2026')
    })
  })
})
