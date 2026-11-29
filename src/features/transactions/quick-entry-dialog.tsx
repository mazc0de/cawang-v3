import { ArrowLeft, X } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AmountInput } from '@/components/amount-input'
import { DatePicker } from '@/components/date-picker'
import { Money } from '@/components/money'
import { NativeSelect } from '@/components/native-select'
import { sentenceCase } from '@/components/sentence-case'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useActiveAccounts } from '@/features/accounts/queries'
import { useCategories } from '@/features/categories/queries'
import { useCurrentProfile } from '@/features/profile/queries'
import type { Account, Category } from '@/lib/database'
import { type IsoDate, todayIn, zonedParts, zonedTimestamp } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { formatDate } from '@/lib/format'
import { parseQuickEntry, type QuickEntryContext, type QuickEntryRow } from '@/lib/quick-entry'
import { cn } from '@/lib/utils'
import { type BulkRow, useBulkInsertTransactions } from './queries'

interface ReviewRow extends QuickEntryRow {
  key: string
}

type Problem = 'amount' | 'date' | 'category' | 'account'

interface QuickEntryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultDate: IsoDate
}

export function QuickEntryDialog({ open, onOpenChange, defaultDate }: QuickEntryDialogProps) {
  const { t } = useTranslation()
  // Matching needs both lists, so wait for them.
  const accounts = useActiveAccounts()
  const categories = useCategories()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94svh] overflow-y-auto sm:max-w-[720px] sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-lg">{t('quickEntry.title')}</DialogTitle>
          <DialogDescription>{t('quickEntry.description')}</DialogDescription>
        </DialogHeader>
        {open && !accounts.isPending && !categories.isPending && (
          <QuickEntryFlow defaultDate={defaultDate} onDone={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function QuickEntryFlow({ defaultDate, onDone }: { defaultDate: IsoDate; onDone: () => void }) {
  const { t } = useTranslation()
  const profile = useCurrentProfile()
  const today = todayIn(profile.timezone)
  const { data: accounts = [] } = useActiveAccounts()
  const { data: allCategories = [] } = useCategories()
  const categories = useMemo(() => allCategories.filter((category) => !category.archived_at), [allCategories])
  const bulkInsert = useBulkInsertTransactions()

  const [text, setText] = useState('')
  const [rows, setRows] = useState<ReviewRow[] | null>(null)

  const context: QuickEntryContext = useMemo(
    () => ({
      categories: categories.map(({ id, name, type }) => ({ id, name, type })),
      accounts: accounts.map(({ id, name }) => ({ id, name })),
      today,
      defaultDate,
      defaultAccountId: accounts[0]?.id ?? '',
    }),
    [categories, accounts, today, defaultDate],
  )
  const lineCount = useMemo(() => text.split(/\r?\n/).filter((line) => line.trim()).length, [text])

  const check = () => {
    const parsed = parseQuickEntry(text, context)
    if (!parsed.length) return
    setRows(parsed.map((row) => ({ ...row, key: `line-${row.line}` })))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      check()
    }
  }

  const problemsOf = (row: ReviewRow): Set<Problem> => {
    const problems = new Set<Problem>()
    if (row.amount === null || row.amount <= 0) problems.add('amount')
    if (row.date > today) problems.add('date')
    if (!row.categoryId) problems.add('category')
    if (!row.accountId) problems.add('account')
    return problems
  }

  const update = (key: string, changes: Partial<ReviewRow>) =>
    setRows((current) => current?.map((row) => (row.key === key ? { ...row, ...changes } : row)) ?? null)

  const save = async () => {
    if (!rows?.length) return void toast.error(t('quickEntry.nothingToSave'))
    const invalid = rows.filter((row) => problemsOf(row).size).length
    if (invalid) return void toast.error(t('bulk.fixRows', { count: invalid }))
    const now = zonedParts(new Date().toISOString(), profile.timezone).time
    const payload: BulkRow[] = rows.map((row) => ({
      type: row.type,
      amount: row.amount!,
      occurred_at: zonedTimestamp(row.date, row.date === today ? now : '12:00', profile.timezone),
      account_id: row.accountId,
      to_account_id: null,
      category_id: row.categoryId,
      note: row.note.trim(),
    }))
    try {
      const count = await bulkInsert.mutateAsync(payload)
      toast.success(t('bulk.saved', { count }))
      onDone()
    } catch (error) {
      toast.error(errorMessage(error, t))
    }
  }

  if (rows === null) {
    const defaultAccount = accounts[0]?.name ?? ''
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="quick-entry-text" className="text-sm font-medium">
            {t('quickEntry.inputLabel')}
          </label>
          <textarea
            id="quick-entry-text"
            autoFocus
            rows={6}
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('quickEntry.placeholder')}
            aria-describedby="quick-entry-format"
            className="min-h-36 w-full resize-y rounded-lg border border-input bg-card px-3 py-2.5 text-base leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
          />
        </div>

        <section id="quick-entry-format" aria-labelledby="quick-entry-format-heading" className="rounded-xl border bg-muted/40 p-4">
          <h3 id="quick-entry-format-heading" className="text-sm font-medium">
            {t('quickEntry.formatHeading')}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{t('quickEntry.formatIntro')}</p>
          <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[8.5rem_1fr]">
            <FormatRow term={t('quickEntry.formatAmount')} body={t('quickEntry.formatAmountBody')} />
            <FormatRow term={t('quickEntry.formatCategory')} body={t('quickEntry.formatCategoryBody')} />
            <FormatRow term={t('quickEntry.formatAccount')} body={t('quickEntry.formatAccountBody', { account: defaultAccount })} />
            <FormatRow
              term={t('quickEntry.formatDate')}
              body={t('quickEntry.formatDateBody', { date: formatDate(defaultDate, profile.language) })}
            />
            <FormatRow term={t('quickEntry.formatNote')} body={t('quickEntry.formatNoteBody')} />
          </dl>
        </section>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {lineCount > 0 ? t('quickEntry.lineCount', { count: lineCount }) : t('quickEntry.shortcut')}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onDone}>
              {t('common.cancel')}
            </Button>
            <Button type="button" onClick={check} disabled={lineCount === 0}>
              {t('quickEntry.check')}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const totals = rows.reduce(
    (sum, row) => {
      if (row.amount && row.amount > 0) sum[row.type] += row.amount
      return sum
    },
    { income: 0, expense: 0 },
  )
  const invalidCount = rows.filter((row) => problemsOf(row).size).length

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t('quickEntry.reviewHint')}</p>

      <ol className="flex flex-col gap-3">
        {rows.map((row) => (
          <ReviewCard
            key={row.key}
            row={row}
            problems={problemsOf(row)}
            today={today}
            accounts={accounts}
            categories={categories}
            canRemove={rows.length > 1}
            onChange={(changes) => update(row.key, changes)}
            onRemove={() => setRows((current) => current?.filter((item) => item.key !== row.key) ?? null)}
          />
        ))}
      </ol>

      <dl className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border px-4 py-3 text-sm">
        <div className="flex items-baseline gap-2">
          <dt className="text-muted-foreground">{t('quickEntry.totalExpense')}</dt>
          <dd>
            <Money amount={totals.expense} tone="expense" />
          </dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-muted-foreground">{t('quickEntry.totalIncome')}</dt>
          <dd>
            <Money amount={totals.income} tone="income" />
          </dd>
        </div>
        {invalidCount > 0 && (
          <p className="w-full text-destructive sm:ml-auto sm:w-auto">{t('bulk.fixRows', { count: invalidCount })}</p>
        )}
      </dl>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <Button type="button" variant="outline" onClick={() => setRows(null)}>
          <ArrowLeft />
          {t('quickEntry.back')}
        </Button>
        <Button type="button" onClick={save} disabled={bulkInsert.isPending}>
          {t('bulk.save', { count: rows.length })}
        </Button>
      </div>
    </div>
  )
}

function FormatRow({ term, body }: { term: string; body: string }) {
  return (
    <>
      <dt className="font-medium">{term}</dt>
      <dd className="text-muted-foreground">{body}</dd>
    </>
  )
}

interface ReviewCardProps {
  row: ReviewRow
  problems: Set<Problem>
  today: IsoDate
  accounts: Account[]
  categories: Category[]
  canRemove: boolean
  onChange: (changes: Partial<ReviewRow>) => void
  onRemove: () => void
}

function ReviewCard({ row, problems, today, accounts, categories, canRemove, onChange, onRemove }: ReviewCardProps) {
  const { t } = useTranslation()
  const id = (field: string) => `${row.key}-${field}`
  const errorId = `${row.key}-errors`
  const messages: string[] = []
  if (problems.has('amount')) messages.push(t('quickEntry.missingAmount'))
  if (problems.has('category')) {
    messages.push(row.categoryQuery ? t('quickEntry.categoryNotFound', { name: row.categoryQuery }) : t('quickEntry.missingCategory'))
  }
  if (problems.has('account')) messages.push(t('quickEntry.accountNotFound', { name: row.accountQuery ?? '' }))
  if (problems.has('date')) messages.push(t('quickEntry.futureDate'))
  const describedBy = messages.length ? errorId : undefined

  const expense = categories.filter((category) => category.type === 'expense')
  const income = categories.filter((category) => category.type === 'income')

  return (
    <li className={cn('rounded-xl border bg-card p-3 sm:p-4', messages.length && 'border-destructive/50')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{t('quickEntry.line', { line: row.line })}</span>
            <span aria-hidden>·</span>
            <span className={cn('font-medium', row.type === 'income' ? 'text-income' : 'text-expense')}>
              {t(`transactionTypes.${row.type}`)}
            </span>
          </p>
          <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground" title={row.source}>
            {row.source}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="-mt-1 -mr-1 shrink-0 text-muted-foreground"
          aria-label={t('quickEntry.remove', { line: row.line })}
          disabled={!canRemove}
          onClick={onRemove}
        >
          <X />
        </Button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_11rem]">
        <Field label={t('quickEntry.name')} htmlFor={id('note')}>
          <Input
            id={id('note')}
            autoCapitalize="sentences"
            value={row.note}
            onChange={(event) => {
              sentenceCase(event)
              onChange({ note: event.target.value })
            }}
          />
        </Field>
        <Field label={t('transactions.amount')} htmlFor={id('amount')}>
          <AmountInput
            id={id('amount')}
            aria-invalid={problems.has('amount')}
            aria-describedby={describedBy}
            className="text-right"
            value={row.amount}
            onChange={(amount) => onChange({ amount })}
          />
        </Field>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Field label={t('transactions.date')} htmlFor={id('date')}>
          <DatePicker
            id={id('date')}
            max={today}
            invalid={problems.has('date')}
            aria-describedby={describedBy}
            value={row.date}
            onChange={(date) => date && onChange({ date })}
          />
        </Field>
        <Field label={t('transactions.category')} htmlFor={id('category')}>
          <NativeSelect
            id={id('category')}
            className="h-10"
            aria-invalid={problems.has('category')}
            aria-describedby={describedBy}
            value={row.categoryId}
            onChange={(event) => {
              const category = categories.find((item) => item.id === event.target.value)
              onChange({ categoryId: event.target.value, ...(category && { type: category.type }) })
            }}
          >
            <option value="">{t('transactions.chooseCategory')}</option>
            <optgroup label={t('transactionTypes.expense')}>
              {expense.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('transactionTypes.income')}>
              {income.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </optgroup>
          </NativeSelect>
        </Field>
        <Field label={t('transactions.account')} htmlFor={id('account')}>
          <NativeSelect
            id={id('account')}
            className="h-10"
            aria-invalid={problems.has('account')}
            aria-describedby={describedBy}
            value={row.accountId}
            onChange={(event) => onChange({ accountId: event.target.value })}
          >
            {!row.accountId && <option value="">{t('transactions.chooseAccount')}</option>}
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      {messages.length > 0 && (
        <ul id={errorId} className="mt-3 flex flex-col gap-0.5 text-sm text-destructive">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </li>
  )
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  )
}
