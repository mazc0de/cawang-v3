import { Lock, Plus } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { AmountToggle } from '@/components/amount-toggle'
import { Money } from '@/components/money'
import { EmptyNote, Section, Stat } from '@/components/section'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccountBalances, useActiveAccounts } from '@/features/accounts/queries'
import { SavingsNote } from '@/features/accounts/savings-note'
import { CycleSummary } from '@/features/budgets/cycle-summary'
import { useBudgetProgress } from '@/features/budgets/queries'
import { BudgetStatusPill } from '@/features/budgets/status-pill'
import { CategoryTile } from '@/features/categories/category-tile'
import { CycleStrip, CycleStripLegend } from '@/features/cycle/cycle-strip'
import { useCurrentCycle, useCycleTransactions } from '@/features/cycle/use-cycle'
import { PendingOccurrenceList } from '@/features/recurring/pending-list'
import { usePendingOccurrences } from '@/features/recurring/queries'
import { useSafePays } from '@/features/safe-pay/queries'
import { useLookups } from '@/features/transactions/lookups'
import { TransactionRow } from '@/features/transactions/transaction-row'
import { currentLanguage } from '@/i18n'
import { summarizeBalances } from '@/lib/balances'
import { dailyAllowance, daysUntilNextCycle } from '@/lib/cycle'
import type { Transaction } from '@/lib/database'
import { diffInDays, zonedParts } from '@/lib/dates'
import { formatCycleRange } from '@/lib/format'
import { netSaved, reservedForSavings } from '@/lib/savings'
import { cn } from '@/lib/utils'
import { useAmountVisibility } from '@/providers/amount-visibility'

const TODAY_ROWS = 5
const SIDE_ROWS = 4

function totalsOf(rows: Transaction[]) {
  return rows.reduce(
    (sum, row) => (row.type === 'transfer' ? sum : { ...sum, [row.type]: sum[row.type] + row.amount }),
    { income: 0, expense: 0 },
  )
}

function MoreLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="rounded-sm text-sm font-semibold text-brand-ink underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
      {children}
    </Link>
  )
}

export function DashboardPage() {
  const { t } = useTranslation()
  const language = currentLanguage()
  const { today, cycle, timezone, startDay } = useCurrentCycle()
  const lookups = useLookups()
  const accounts = useActiveAccounts()
  const { data: balances } = useAccountBalances()
  const cycleTransactions = useCycleTransactions(cycle, timezone)
  const budgets = useBudgetProgress(cycle, timezone)
  const pending = usePendingOccurrences(today)
  const safePays = useSafePays()
  const { isHidden } = useAmountVisibility()

  const balance = summarizeBalances(accounts.data ?? [], balances)
  const hasSavings = (accounts.data ?? []).some((account) => account.is_savings)
  // Archived savings accounts still count for what was moved this Cycle.
  const savingsIds = new Set([...lookups.accounts.values()].filter((account) => account.is_savings).map((account) => account.id))
  const available = balance.available
  const cycleRows = cycleTransactions.data ?? []
  const todayRows = cycleRows.filter((row) => zonedParts(row.occurred_at, timezone).date === today).reverse()
  const todayTotals = totalsOf(todayRows)
  const cycleTotals = totalsOf(cycleRows)
  const daysLeft = daysUntilNextCycle(today, startDay)
  const perDay = dailyAllowance(available, daysLeft)
  const cycleLength = diffInDays(cycle.end, cycle.start) + 1
  const dayNumber = diffInDays(today, cycle.start) + 1
  const atRisk = (budgets.data ?? []).filter((row) => row.status !== 'safe')
  const waiting = pending.data ?? []
  const dueDates = new Set(
    (safePays.data ?? [])
      .filter((item) => item.status === 'pending' && item.due_date && item.due_date >= cycle.start && item.due_date <= cycle.end)
      .map((item) => item.due_date!),
  )

  const loading = accounts.isPending || cycleTransactions.isPending

  return (
    <>
      <h1 className="sr-only">{t('nav.dashboard')}</h1>

      {/* The top bar's lilac runs on into the balance, so the page opens on the one number that matters. */}
      <div className="shell full-bleed -mt-6 lg:-mt-10">
        <div className="mx-auto max-w-[1280px] px-4 pt-4 pb-6 sm:px-6 lg:px-10 lg:pt-8 lg:pb-9">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <section aria-label={t('money.availableBalance')} className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="text-[15px] font-semibold">{t('money.availableBalance')}</p>
                <AmountToggle privacyKey="summary" name={t('money.availableBalance')} />
              </div>
              {accounts.isPending ? (
                <Skeleton className="mt-1 h-16 w-72 lg:h-24" />
              ) : (
                <Money
                  amount={available}
                  privacyKey="summary"
                  tone={available < 0 && !isHidden('summary') ? 'expense' : 'default'}
                  className="figure block text-[clamp(3.25rem,16.5vw,4.5rem)] leading-none font-extrabold tracking-[-0.03em] lg:text-[6.5rem]"
                />
              )}
              {/* Available Balance spread over the days left until payday, today included. */}
              {!accounts.isPending && (
                <p className="mt-3 text-[15px]">
                  <Trans
                    i18nKey="dashboard.dailyAllowance"
                    components={{
                      amount: <Money amount={perDay} privacyKey="summary" tone={perDay === 0 ? 'expense' : 'default'} className="font-bold" />,
                    }}
                  />
                  <span className="text-muted-foreground">, {t('dashboard.paydayIn', { count: daysLeft }).toLocaleLowerCase(language)}</span>
                </p>
              )}
            </section>

            <div className="flex flex-col gap-4 lg:items-end">
              <dl className={cn('grid grid-cols-2 gap-x-8 gap-y-3', hasSavings && 'sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3')}>
                <div>
                  <dt className="flex h-6 items-center text-sm text-muted-foreground">{t('money.totalBalance')}</dt>
                  <dd>
                    <Money amount={balance.total} privacyKey="summary" className="figure text-2xl" />
                  </dd>
                </div>
                <div>
                  <dt className="flex h-6 items-center text-sm text-muted-foreground">
                    <Link to="/safe-pay" className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline">
                      <Lock className="size-3.5" />
                      {t('money.lockedFunds')}
                    </Link>
                  </dt>
                  <dd>
                    <Money amount={balance.locked} privacyKey="summary" tone={balance.locked ? 'locked' : 'muted'} className="figure text-2xl" />
                  </dd>
                </div>
                {hasSavings && (
                  <div>
                    <dt className="flex h-6 items-center text-sm text-muted-foreground">{t('money.savings')}</dt>
                    <dd>
                      <Money amount={balance.savings} privacyKey="summary" className="figure text-2xl" />
                    </dd>
                  </div>
                )}
              </dl>
              <Button asChild size="lg" className="hidden lg:inline-flex">
                <Link to="/transactions?new=1">
                  <Plus />
                  {t('nav.addTransaction')}
                </Link>
              </Button>
            </div>
          </div>

          <section aria-label={t('dashboard.thisCycle')} className="mt-7 lg:mt-9">
            {loading ? (
              <Skeleton className="h-[164px] sm:h-[196px]" />
            ) : (
              <CycleStrip
                cycle={cycle}
                today={today}
                transactions={cycleRows}
                timezone={timezone}
                dueDates={dueDates}
                allowance={perDay}
                className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 xl:mx-0 xl:px-0"
              />
            )}
            <CycleStripLegend className="mt-4" />
          </section>
        </div>
      </div>

      {accounts.data && cycleTransactions.data && safePays.data && (
        <SavingsNote
          className="mt-6 lg:mt-8"
          saved={netSaved(cycleRows, savingsIds)}
          reserved={reservedForSavings(safePays.data, savingsIds)}
          hasSavingsAccount={hasSavings}
        />
      )}

      <Section
        className="mt-8 lg:mt-12"
        title={t('dashboard.thisCycle')}
        action={
          <p className="num text-sm text-muted-foreground">
            {formatCycleRange(cycle, language)}, {t('dashboard.dayOfCycle', { day: dayNumber, total: cycleLength }).toLocaleLowerCase(language)}
          </p>
        }
      >
        {/* Phones get two columns and the net on its own row: an 8-digit salary must never collide. */}
        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
          <Stat label={t('transactionTypes.income')}>
            <Money amount={cycleTotals.income} tone={cycleTotals.income ? 'income' : 'muted'} />
          </Stat>
          <Stat label={t('transactionTypes.expense')}>
            <Money amount={cycleTotals.expense} tone={cycleTotals.expense ? 'expense' : 'muted'} />
          </Stat>
          <Stat label={t('dashboard.net')} className="col-span-2 sm:col-span-1">
            <Money amount={cycleTotals.income - cycleTotals.expense} />
          </Stat>
        </div>
      </Section>

      <div className="mt-10 grid items-start gap-10 lg:mt-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
        <Section
          title={t('dashboard.today')}
          action={
            <MoreLink to="/transactions">
              {todayRows.length > TODAY_ROWS ? t('dashboard.viewAllCount', { count: todayRows.length }) : t('dashboard.openTransactions')}
            </MoreLink>
          }
        >
          {cycleTransactions.isPending ? (
            <div className="mt-3 flex flex-col gap-2">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          ) : todayRows.length === 0 ? (
            <EmptyNote
              action={
                <Button size="sm" asChild>
                  <Link to="/transactions?new=1">
                    <Plus />
                    {t('nav.addTransaction')}
                  </Link>
                </Button>
              }
            >
              {t('dashboard.nothingToday')}
            </EmptyNote>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('transactionTypes.income')} <Money amount={todayTotals.income} className="font-semibold text-foreground" />
                {', '}
                {t('transactionTypes.expense').toLocaleLowerCase(language)} <Money amount={todayTotals.expense} className="font-semibold text-foreground" />
              </p>
              <ul className="-mx-2 mt-3 border-b">
                {todayRows.slice(0, TODAY_ROWS).map((row) => (
                  <TransactionRow key={row.id} transaction={row} lookups={lookups} timezone={timezone} />
                ))}
              </ul>
            </>
          )}
        </Section>

        <div className="flex min-w-0 flex-col gap-10">
          <Section title={t('nav.budgets')} action={<MoreLink to="/budgets">{t('dashboard.manageBudgets')}</MoreLink>}>
            {budgets.isPending ? (
              <Skeleton className="mt-3 h-24" />
            ) : (budgets.data ?? []).length === 0 ? (
              <EmptyNote>{t('dashboard.noBudgets')}</EmptyNote>
            ) : (
              <>
                <div className="mt-2">
                  <CycleSummary rows={budgets.data!} compact />
                </div>
                {atRisk.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">{t('dashboard.allBudgetsSafe')}</p>
                ) : (
                  <ul className="-mx-2 mt-4 border-b">
                    {atRisk.slice(0, SIDE_ROWS).map((row) => {
                      const left = row.budget.amount - row.spent
                      return (
                        <li key={row.budget.id} className="list-row">
                          <CategoryTile icon={row.category?.icon ?? 'tag'} color={row.category?.color ?? 'slate'} className="size-9" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-semibold">{row.category?.name}</span>
                            <span className="block text-[13px]">
                              {left < 0 ? (
                                <Money amount={-left} tone="expense" signed />
                              ) : (
                                <span className="text-muted-foreground">
                                  {t('budgets.leftShort')} <Money amount={left} className="text-foreground" />
                                </span>
                              )}
                            </span>
                          </span>
                          <BudgetStatusPill status={row.status} />
                        </li>
                      )
                    })}
                  </ul>
                )}
              </>
            )}
          </Section>

          <Section
            title={t('recurring.waitingHeading', { count: waiting.length })}
            action={
              <MoreLink to="/recurring">
                {waiting.length > SIDE_ROWS ? t('dashboard.viewAllCount', { count: waiting.length }) : t('dashboard.openRecurring')}
              </MoreLink>
            }
          >
            {pending.isPending ? (
              <Skeleton className="mt-3 h-24" />
            ) : waiting.length === 0 ? (
              <EmptyNote>{t('recurring.nothingWaiting')}</EmptyNote>
            ) : (
              <div className="mt-3">
                <PendingOccurrenceList occurrences={waiting.slice(0, SIDE_ROWS)} stacked />
              </div>
            )}
          </Section>
        </div>
      </div>
    </>
  )
}
