import { addDays, daysInMonth, type IsoDate, parseIsoDate, toIsoDate } from './dates'
import { capitalizeSentences } from './text'

/**
 * Quick Entry: one Transaction per typed line, in any word order.
 *
 *   kopi susu 25rb #makan @gopay kemarin
 *   gaji +8,5jt @bca 25/11
 *
 * - Amount: "25000", "25.000", "25rb", "25k", "1,5jt", "Rp 25.000". A leading "+" makes it Income.
 * - Category: "#makan" (prefix of the name is enough). Without it, a word equal to a Category name
 *   is used ("gaji 8jt" picks Gaji). The Category decides Income or Expense.
 * - Account: "@bca". Without it, the default Account.
 * - Date: "hari ini", "kemarin", "kemarin lusa", "tgl 25", "25/11", "25/11/2026", "25 nov",
 *   "2026-11-25". Without it, the default date. A date without a year is never in the future.
 * - Whatever is left is the note.
 */

export type QuickEntryType = 'income' | 'expense'

export interface QuickEntryContext {
  categories: ReadonlyArray<{ id: string; name: string; type: QuickEntryType }>
  accounts: ReadonlyArray<{ id: string; name: string }>
  today: IsoDate
  defaultDate: IsoDate
  defaultAccountId: string
}

export interface QuickEntryRow {
  /** 1-based line number in the typed text. */
  line: number
  source: string
  note: string
  amount: number | null
  date: IsoDate
  type: QuickEntryType
  /** Empty when no Category was typed or the typed one did not match. */
  categoryId: string
  /** What followed "#", kept so the review can say which name was not found. */
  categoryQuery: string | null
  /** Empty when the typed "@account" did not match. */
  accountId: string
  accountQuery: string | null
}

export function parseQuickEntry(text: string, context: QuickEntryContext): QuickEntryRow[] {
  return text
    .split(/\r?\n/)
    .map((source, index) => ({ source: source.trim(), line: index + 1 }))
    .filter(({ source }) => source)
    .map(({ source, line }) => parseLine(source, line, context))
}

function parseLine(source: string, line: number, context: QuickEntryContext): QuickEntryRow {
  const tokens = source.split(/\s+/)

  const categoryQuery = takePrefixed(tokens, '#')
  const accountQuery = takePrefixed(tokens, '@')
  const date = takeDate(tokens, context.today)
  const amount = takeAmount(tokens)

  const note = capitalizeSentences(tokens.join(' '))
  const wantedType = amount?.type ?? null

  const category =
    categoryQuery !== null
      ? matchByName(categoriesOf(context, wantedType), categoryQuery)
      : guessCategory(categoriesOf(context, wantedType), tokens)

  const account = accountQuery !== null ? matchByName(context.accounts, accountQuery) : null

  return {
    line,
    source,
    note,
    amount: amount?.value ?? null,
    date: date ?? context.defaultDate,
    type: category?.type ?? wantedType ?? 'expense',
    categoryId: category?.id ?? '',
    categoryQuery,
    accountId: accountQuery !== null ? (account?.id ?? '') : context.defaultAccountId,
    accountQuery,
  }
}

// ---------------------------------------------------------------- names

/** "Makan & Minum" → "makanminum", so "#makan-minum" and "#MakanMinum" both match. */
function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
}

function categoriesOf(context: QuickEntryContext, type: QuickEntryType | null) {
  return type ? context.categories.filter((category) => category.type === type) : context.categories
}

/**
 * Exact name first, then names that start with the query, then names that contain it. A stage
 * with more than one hit is ambiguous unless Expense breaks the tie ("Lainnya" exists as both).
 */
function matchByName<T extends { name: string; type?: QuickEntryType }>(items: readonly T[], query: string): T | null {
  const wanted = normalize(query)
  if (!wanted) return null
  const stages: Array<(name: string) => boolean> = [
    (name) => name === wanted,
    (name) => name.startsWith(wanted),
    (name) => name.includes(wanted),
  ]
  for (const test of stages) {
    const hits = items.filter((item) => test(normalize(item.name)))
    const picked = pickOne(hits)
    if (picked !== undefined) return picked
  }
  return null
}

/** One hit, or the only Expense among hits of both types; null when ambiguous, undefined when none. */
function pickOne<T extends { type?: QuickEntryType }>(hits: T[]): T | null | undefined {
  if (hits.length === 0) return undefined
  if (hits.length === 1) return hits[0]
  const expenses = hits.filter((hit) => hit.type === 'expense')
  return expenses.length === 1 && hits.every((hit) => hit.type) ? expenses[0] : null
}

/** A word of the note equal to a Category name, or to its first word ("makan" → "Makan & Minum"). */
function guessCategory<T extends { name: string; type: QuickEntryType }>(items: readonly T[], words: string[]): T | null {
  const typed = new Set(words.map(normalize).filter(Boolean))
  const hits = items.filter((item) => {
    const firstWord = normalize(item.name.trim().split(/\s+/)[0] ?? '')
    return typed.has(normalize(item.name)) || typed.has(firstWord)
  })
  return pickOne(hits) ?? null
}

// ---------------------------------------------------------------- tokens

/** Removes the first "#word" (or "@word") token and returns the word. */
function takePrefixed(tokens: string[], prefix: string): string | null {
  const index = tokens.findIndex((token) => token.length > 1 && token.startsWith(prefix))
  if (index < 0) return null
  const [token] = tokens.splice(index, 1)
  return token.slice(prefix.length)
}

// ---------------------------------------------------------------- dates

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2, peb: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agus: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, november: 11, nop: 11, nopember: 11,
  des: 12, desember: 12, dec: 12, december: 12,
}

const TODAY_WORDS = new Set(['today', 'hariini'])
const YESTERDAY_WORDS = new Set(['kemarin', 'kemaren', 'kmrn', 'kmarin', 'yesterday'])

function validDate(year: number, month: number, day: number): IsoDate | null {
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null
  return toIsoDate(year, month, day)
}

/** Day and month without a year: this year, or last year when that would be in the future. */
function pastDayMonth(day: number, month: number, today: IsoDate): IsoDate | null {
  const { year } = parseIsoDate(today)
  const thisYear = validDate(year, month, day)
  if (thisYear && thisYear <= today) return thisYear
  return validDate(year - 1, month, day) ?? thisYear
}

/** Day of this month, or of last month when that would be in the future. */
function pastDayOfMonth(day: number, today: IsoDate): IsoDate | null {
  if (day < 1 || day > 31) return null
  const { year, month } = parseIsoDate(today)
  const thisMonth = toIsoDate(year, month, Math.min(day, daysInMonth(year, month)))
  if (thisMonth <= today) return thisMonth
  const previous = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }
  return toIsoDate(previous.year, previous.month, Math.min(day, daysInMonth(previous.year, previous.month)))
}

function fullYear(text: string): number {
  const year = Number(text)
  return text.length === 2 ? 2000 + year : year
}

/** Removes the first date phrase from the tokens and returns its date. */
function takeDate(tokens: string[], today: IsoDate): IsoDate | null {
  const lower = tokens.map((token) => token.toLowerCase().replace(/[,;]$/, ''))
  for (let i = 0; i < tokens.length; i++) {
    const word = lower[i]
    const next = lower[i + 1] ?? ''
    const take = (count: number, date: IsoDate | null) => {
      if (!date) return null
      tokens.splice(i, count)
      return date
    }
    let found: IsoDate | null = null

    if (YESTERDAY_WORDS.has(word) && next === 'lusa') found = take(2, addDays(today, -2))
    else if (TODAY_WORDS.has(word)) found = take(1, today)
    else if (TODAY_WORDS.has(word + next)) found = take(2, today)
    else if (YESTERDAY_WORDS.has(word)) found = take(1, addDays(today, -1))
    else if ((word === 'tgl' || word === 'tanggal') && /^\d{1,2}$/.test(next)) found = take(2, pastDayOfMonth(Number(next), today))
    else if (/^tgl\d{1,2}$/.test(word)) found = take(1, pastDayOfMonth(Number(word.slice(3)), today))
    else {
      let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(word)
      if (match) found = take(1, validDate(Number(match[1]), Number(match[2]), Number(match[3])))
      else if ((match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/.exec(word))) {
        found = take(1, validDate(fullYear(match[3]), Number(match[2]), Number(match[1])))
      } else if ((match = /^(\d{1,2})[/-](\d{1,2})$/.exec(word))) {
        found = take(1, pastDayMonth(Number(match[1]), Number(match[2]), today))
      } else if (/^\d{1,2}$/.test(word) && MONTHS[next]) {
        const yearText = lower[i + 2] ?? ''
        found = /^\d{4}$/.test(yearText)
          ? take(3, validDate(Number(yearText), MONTHS[next], Number(word)))
          : take(2, pastDayMonth(Number(word), MONTHS[next], today))
      }
    }
    if (found) return found
  }
  return null
}

// ---------------------------------------------------------------- amounts

const MULTIPLIERS: Record<string, number> = {
  k: 1_000, rb: 1_000, ribu: 1_000, rbu: 1_000,
  jt: 1_000_000, juta: 1_000_000,
}

const AMOUNT = /^([+-])?(rp\.?)?(\d[\d.,]*)(k|rb|rbu|ribu|jt|juta)?$/i

interface Amount {
  value: number
  type: QuickEntryType | null
}

/** "25.000" and "25,000" are thousands; "12.500,00" drops its cents; with a suffix "1,5" is one and a half. */
function amountValue(digits: string, suffix: string | undefined): number | null {
  if (suffix) {
    const number = digits.replace(',', '.')
    const dots = number.split('.').length - 1
    const decimal = dots === 1 && !/\.\d{3}$/.test(number)
    const value = Number(decimal ? number : number.replaceAll('.', ''))
    return Number.isFinite(value) ? Math.round(value * MULTIPLIERS[suffix.toLowerCase()]) : null
  }
  const withoutCents = digits.replace(/[.,]\d{1,2}$/, '')
  if (!/^\d{1,3}([.,]\d{3})*$|^\d+$/.test(withoutCents)) return null
  return Number(withoutCents.replace(/[.,]/g, ''))
}

/**
 * Removes the amount from the tokens. A figure with a suffix, "Rp" or a sign wins over a bare
 * number, so "beli 2 kopi 30rb" is 30.000; among bare numbers the last one wins.
 */
function takeAmount(tokens: string[]): Amount | null {
  // Join "Rp 25.000", "+ 25rb" and "25 rb" into one token first.
  for (let i = tokens.length - 2; i >= 0; i--) {
    const joined = tokens[i] + tokens[i + 1]
    const prefixOnly = /^([+-]|[+-]?rp\.?)$/i.test(tokens[i])
    const suffixOnly = /^(k|rb|rbu|ribu|jt|juta)$/i.test(tokens[i + 1])
    if ((prefixOnly || suffixOnly) && AMOUNT.test(joined)) tokens.splice(i, 2, joined)
  }

  let best: { index: number; amount: Amount; strong: boolean } | null = null
  for (const [index, token] of tokens.entries()) {
    const match = AMOUNT.exec(token.replace(/[,;]$/, ''))
    if (!match) continue
    const [, sign, rp, digits, suffix] = match
    const value = amountValue(digits, suffix)
    if (value === null || value <= 0) continue
    const strong = Boolean(sign || rp || suffix)
    if (best?.strong && !strong) continue
    best = { index, strong, amount: { value, type: sign === '+' ? 'income' : sign === '-' ? 'expense' : null } }
  }
  if (!best) return null
  tokens.splice(best.index, 1)
  return best.amount
}
