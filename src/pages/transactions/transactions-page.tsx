import { format } from 'date-fns'
import { CalendarDays, ChevronLeft, ChevronRight, Keyboard, Plus, Search, Table2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { CalendarPopover } from '@/components/date-picker'
import { Money } from '@/components/money'
import { PageHeader } from '@/components/page-header'
import { EmptyNote, Stat } from '@/components/section'
import { SegmentedControl } from '@/components/segmented-control'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { AvailableBalanceList } from '@/features/accounts/available-list'
import { useAccounts } from '@/features/accounts/queries'
import { useCategories } from '@/features/categories/queries'
import { useCurrentProfile } from '@/features/profile/queries'
import { BulkEntryDialog } from '@/features/transactions/bulk-entry-dialog'
import { QuickEntryDialog } from '@/features/transactions/quick-entry-dialog'
import { useLookups } from '@/features/transactions/lookups'
import { TransactionRow } from '@/features/transactions/transaction-row'
import { fetchTransaction, useDayTransactions, useTransactionSearch } from '@/features/transactions/queries'
import { TransactionDialog } from '@/features/transactions/transaction-dialog'
import { currentLanguage } from '@/i18n'
import type { Transaction, TransactionType } from '@/lib/database'
import { addDays, type IsoDate, isoDateToLocalDate, todayIn, zonedParts } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { dateLocale, formatDate } from '@/lib/format'

type Filter = 'all' | TransactionType

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function sumBy(rows: Transaction[], type: TransactionType) {
  return rows.reduce((sum, row) => (row.type === type ? sum + row.amount : sum), 0)
}

function RowSkeletons() {
  return (
    <ul aria-hidden="true" className="-mx-2 mt-3">
      {[0, 1, 2].map((index) => (
        <li key={index} className="list-row">
          <Skeleton className="size-10 rounded-full" />
          <span className="flex-1">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-1.5 h-3 w-24" />
          </span>
          <Skeleton className="h-4 w-20" />
        </li>
      ))}
    </ul>
  )
}

export function TransactionsPage() {
  const { t } = useTranslation()
  const profile = useCurrentProfile()
  const language = currentLanguage()
  const today = todayIn(profile.timezone)
  const [params, setParams] = useSearchParams()
  const requested = params.get('date')
  const date = requested && ISO_DATE.test(requested) && requested <= today ? requested : today

  const [filter, setFilter] = useState<Filter>('all')
  const [searchText, setSearchText] = useState('')
  const [searchAllDates, setSearchAllDates] = useState(false)
  const [editing, setEditing] = useState<{ open: boolean; transaction: Transaction | null }>({ open: false, transaction: null })
  const [bulkOpen, setBulkOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)

  const { data: accountList = [] } = useAccounts()
  const { data: categoryList = [] } = useCategories()
  const lookups = useLookups()

  const day = useDayTransactions(date, profile.timezone)
  const query = searchText.trim()
  const search = useTransactionSearch(
    query
      ? {
          text: query,
          accountIds: accountList.filter((a) => a.name.toLowerCase().includes(query.toLowerCase())).map((a) => a.id),
          categoryIds: categoryList.filter((c) => c.name.toLowerCase().includes(query.toLowerCase())).map((c) => c.id),
          day: searchAllDates ? null : { date, timezone: profile.timezone },
        }
      : null,
  )

  // The bottom bar's "+" lands here with ?new=1, the savings reminder with ?new=savings; closing the form drops the flag.
  const newParam = params.get('new')
  const newFromNav = newParam === '1' || newParam === 'savings'
  const closeForm = () => {
    setEditing({ open: false, transaction: null })
    if (newFromNav)
      setParams(
        (current) => {
          current.delete('new')
          return current
        },
        { replace: true },
      )
  }

  const goTo = (next: IsoDate) =>
    setParams((current) => {
      if (next === today) current.delete('date')
      else current.set('date', next)
      return current
    })

  const openTransaction = async (transaction: Transaction) => {
    // An Admin Fee is edited through the Transfer it belongs to.
    if (transaction.parent_transaction_id) {
      try {
        setEditing({ open: true, transaction: await fetchTransaction(transaction.parent_transaction_id) })
      } catch (error) {
        toast.error(errorMessage(error, t))
      }
      return
    }
    setEditing({ open: true, transaction })
  }

  const source = query ? search : day
  const rows = source.data ?? []
  const visible = filter === 'all' ? rows : rows.filter((row) => row.type === filter)
  const dayRows = day.data ?? []
  const income = sumBy(dayRows, 'income')
  const expense = sumBy(dayRows, 'expense')

  const local = isoDateToLocalDate(date)

  const groups = useMemo(() => {
    if (!query || !searchAllDates) return null
    const byDate = new Map<IsoDate, Transaction[]>()
    for (const row of visible) {
      const day = zonedParts(row.occurred_at, profile.timezone).date
      byDate.set(day, [...(byDate.get(day) ?? []), row])
    }
    return [...byDate.entries()]
  }, [query, searchAllDates, visible, profile.timezone])

  const count = (type: TransactionType) => rows.filter((row) => row.type === type).length

  return (
    <>
      <PageHeader
        title={t('nav.transactions')}
        actions={
          <>
            <Button variant="outline" onClick={() => setQuickOpen(true)} aria-label={t('quickEntry.title')}>
              <Keyboard />
              <span className="hidden sm:inline">{t('quickEntry.title')}</span>
            </Button>
            <Button variant="outline" onClick={() => setBulkOpen(true)} aria-label={t('bulk.title')}>
              <Table2 />
              <span className="hidden sm:inline">{t('bulk.title')}</span>
            </Button>
            <Button onClick={() => setEditing({ open: true, transaction: null })} className="hidden sm:inline-flex">
              <Plus />
              {t('nav.addTransaction')}
            </Button>
          </>
        }
      />

      <div className="mt-8 grid items-start gap-x-16 gap-y-8 lg:mt-12 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* The day itself, like a page off a tear-off calendar, with what came in and went out. */}
        <aside className="lg:sticky lg:top-24">
          <div className="flex items-center gap-4 lg:block">
            <div className="flex items-end gap-3">
              <span className="display text-[6rem] leading-[0.8] lg:text-[10rem]" aria-hidden="true">
                {local.getDate()}
              </span>
              <span className="pb-0.5 leading-tight lg:pb-1.5">
                <span className="block text-lg font-bold">{format(local, 'EEEE', { locale: dateLocale(language) })}</span>
                <span className="block text-[15px] text-muted-foreground">{format(local, 'MMMM yyyy', { locale: dateLocale(language) })}</span>
              </span>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-1.5">
            <Button variant="secondary" size="icon" aria-label={t('transactions.previousDay')} onClick={() => goTo(addDays(date, -1))}>
              <ChevronLeft />
            </Button>
            <CalendarPopover value={date} onChange={goTo} max={today} open={pickerOpen} onOpenChange={setPickerOpen}>
              <Button variant="secondary" aria-label={`${t('transactions.pickDate')}: ${formatDate(date, language)}`}>
                <CalendarDays />
                {t('transactions.pickDate')}
              </Button>
            </CalendarPopover>
            <Button variant="secondary" size="icon" aria-label={t('transactions.nextDay')} disabled={date >= today} onClick={() => goTo(addDays(date, 1))}>
              <ChevronRight />
            </Button>
            {date !== today && (
              <Button variant="ghost" onClick={() => goTo(today)}>
                {t('transactions.today')}
              </Button>
            )}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-1">
            <Stat label={t('transactions.dayIncome')}>
              <Money amount={income} tone={income ? 'income' : 'muted'} />
            </Stat>
            <Stat label={t('transactions.dayExpense')}>
              <Money amount={expense} tone={expense ? 'expense' : 'muted'} />
            </Stat>
          </div>
          <p className="mt-3 text-[13px] text-muted-foreground">{t('transactions.transfersExcluded')}</p>
          <AvailableBalanceList className="mt-10 hidden lg:block" />
        </aside>

        <section aria-label={t('nav.transactions')} className="min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder={t('transactions.searchPlaceholder')}
                aria-label={t('transactions.search')}
                className="h-11 rounded-full pl-10"
              />
            </div>
            {query && (
              <label className="flex items-center gap-2 text-sm whitespace-nowrap">
                <Switch checked={searchAllDates} onCheckedChange={setSearchAllDates} />
                {t('transactions.searchAllDates')}
              </label>
            )}
          </div>
          <SegmentedControl<Filter>
            label={t('transactions.filter')}
            value={filter}
            onChange={setFilter}
            className="-mx-4 mt-3 flex flex-nowrap overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0 *:flex-none"
            options={[
              { value: 'all', label: t('transactions.filterAll') },
              { value: 'income', label: `${t('transactionTypes.income')} ${count('income')}` },
              { value: 'expense', label: `${t('transactionTypes.expense')} ${count('expense')}` },
              { value: 'transfer', label: `${t('transactionTypes.transfer')} ${count('transfer')}` },
            ]}
          />
          <h2 className="section-title mt-6">
            {query ? t('transactions.resultsCount', { count: visible.length }) : t('transactions.dayCount', { count: visible.length })}
          </h2>

          {source.isPending && (!query || search.fetchStatus !== 'idle') ? (
            <RowSkeletons />
          ) : source.isError ? (
            <EmptyNote
              action={
                <Button variant="outline" size="sm" onClick={() => source.refetch()}>
                  {t('common.retry')}
                </Button>
              }
            >
              {t('errors.loadFailed')}
            </EmptyNote>
          ) : visible.length === 0 ? (
            <EmptyNote
              action={
                !query && (
                  <Button size="sm" onClick={() => setEditing({ open: true, transaction: null })}>
                    <Plus />
                    {t('nav.addTransaction')}
                  </Button>
                )
              }
            >
              {query ? t('transactions.noResults', { query }) : t('transactions.emptyDay')}
            </EmptyNote>
          ) : groups ? (
            groups.map(([groupDate, items]) => (
              <div key={groupDate} className="mt-5">
                <h3 className="pb-2 text-sm font-semibold">{formatDate(groupDate, language)}</h3>
                <ul className="-mx-2 border-b">
                  {items.map((row) => (
                    <TransactionRow key={row.id} transaction={row} lookups={lookups} timezone={profile.timezone} onOpen={openTransaction} />
                  ))}
                </ul>
              </div>
            ))
          ) : (
            <ul className="-mx-2 mt-3 border-b">
              {visible.map((row) => (
                <TransactionRow key={row.id} transaction={row} lookups={lookups} timezone={profile.timezone} onOpen={openTransaction} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <TransactionDialog
        open={editing.open || newFromNav}
        onOpenChange={(open) => (open ? setEditing((current) => ({ ...current, open })) : closeForm())}
        transaction={newFromNav ? null : editing.transaction}
        defaultDate={date}
        forSavings={newParam === 'savings'}
      />
      <BulkEntryDialog open={bulkOpen} onOpenChange={setBulkOpen} defaultDate={date} />
      <QuickEntryDialog open={quickOpen} onOpenChange={setQuickOpen} defaultDate={date} />
    </>
  )
}
