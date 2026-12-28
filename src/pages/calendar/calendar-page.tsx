import { format } from 'date-fns'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Money } from '@/components/money'
import { PageHeader } from '@/components/page-header'
import { Stat } from '@/components/section'
import { Skeleton } from '@/components/ui/skeleton'
import { CycleNavigator } from '@/features/cycle/cycle-navigator'
import { useCurrentCycle, useCycleTransactions } from '@/features/cycle/use-cycle'
import { currentLanguage } from '@/i18n'
import { shiftCycle } from '@/lib/cycle'
import { addDays, diffInDays, type IsoDate, isoDateToLocalDate, parseIsoDate, zonedParts } from '@/lib/dates'
import { dateLocale, formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useMaskedFormat } from '@/providers/amount-visibility'

interface DayTotals {
  income: number
  expense: number
}

/** Monday = 0 … Sunday = 6. */
function weekdayIndex(date: IsoDate): number {
  return (isoDateToLocalDate(date).getDay() + 6) % 7
}

export function CalendarPage() {
  const { t } = useTranslation()
  const language = currentLanguage()
  const current = useCurrentCycle()
  const [offset, setOffset] = useState(0)
  const cycle = shiftCycle(current.cycle, current.startDay, offset)
  const transactions = useCycleTransactions(cycle, current.timezone)
  const masked = useMaskedFormat()

  const totals = useMemo(() => {
    const byDay = new Map<IsoDate, DayTotals>()
    for (const row of transactions.data ?? []) {
      if (row.type === 'transfer') continue
      const date = zonedParts(row.occurred_at, current.timezone).date
      const day = byDay.get(date) ?? { income: 0, expense: 0 }
      day[row.type] += row.amount
      byDay.set(date, day)
    }
    return byDay
  }, [transactions.data, current.timezone])

  const days = Array.from({ length: diffInDays(cycle.end, cycle.start) + 1 }, (_, index) => addDays(cycle.start, index))
  const leading = weekdayIndex(cycle.start)
  const cycleIncome = [...totals.values()].reduce((sum, day) => sum + day.income, 0)
  const cycleExpense = [...totals.values()].reduce((sum, day) => sum + day.expense, 0)
  const net = cycleIncome - cycleExpense
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    format(isoDateToLocalDate(addDays('2026-10-26', index)), 'EEE', { locale: dateLocale(language) }),
  )

  return (
    <>
      <PageHeader title={t('nav.calendar')} />
      <div className="mt-4">
        <CycleNavigator cycle={cycle} offset={offset} onOffsetChange={setOffset} />
      </div>

      <section className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3" aria-label={t('calendar.cycleTotals')}>
        <Stat label={t('transactionTypes.income')}>
          <Money amount={cycleIncome} tone={cycleIncome ? 'income' : 'muted'} />
        </Stat>
        <Stat label={t('transactionTypes.expense')}>
          <Money amount={cycleExpense} tone={cycleExpense ? 'expense' : 'muted'} />
        </Stat>
        <Stat label={t('calendar.net')} className="col-span-2 sm:col-span-1">
          <Money amount={net} />
        </Stat>
      </section>

      <section className="mt-8" aria-label={t('nav.calendar')}>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {weekdays.map((name) => (
            <div key={name} className="pb-1 pl-1.5 text-[13px] font-semibold text-muted-foreground sm:pl-2.5">
              {name}
            </div>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {Array.from({ length: leading }, (_, index) => (
            <li key={`blank-${index}`} aria-hidden="true" />
          ))}
          {days.map((date) => {
            const { day } = parseIsoDate(date)
            const totalsForDay = totals.get(date)
            const isFuture = date > current.today
            const isToday = date === current.today
            const firstOfMonth = day === 1 || date === cycle.start
            const label = firstOfMonth
              ? format(isoDateToLocalDate(date), language === 'id' ? 'd MMM' : 'MMM d', { locale: dateLocale(language) })
              : String(day)
            const content = (
              <>
                <span
                  className={cn(
                    'figure text-xl leading-none sm:text-2xl',
                    isFuture && 'text-muted-foreground',
                  )}
                >
                  <span className="sm:hidden">{day}</span>
                  <span className="hidden sm:inline">{label}</span>
                </span>
                {transactions.isPending ? (
                  <Skeleton className="mt-2 h-3 w-12" />
                ) : (
                  totalsForDay && (
                    <span className="num mt-auto flex w-full min-w-0 flex-col gap-0.5 text-[11px] leading-tight max-sm:tracking-tight max-sm:[font-stretch:72%] sm:text-[13px]">
                      {totalsForDay.income > 0 && (
                        <span className="truncate font-semibold text-income">
                          +<span className="sm:hidden">{masked.formatCompact(totalsForDay.income, language)}</span>
                          <Money amount={totalsForDay.income} className="hidden sm:inline" />
                        </span>
                      )}
                      {totalsForDay.expense > 0 && (
                        <span className="truncate font-semibold text-expense">
                          −<span className="sm:hidden">{masked.formatCompact(totalsForDay.expense, language)}</span>
                          <Money amount={totalsForDay.expense} className="hidden sm:inline" />
                        </span>
                      )}
                    </span>
                  )
                )}
              </>
            )
            // Today is the lilac day; days to come are only outlined, since nothing has happened on them.
            const cell = cn(
              'flex h-full min-h-[4.75rem] flex-col items-start overflow-hidden rounded-lg p-1 pt-1.5 sm:min-h-28 sm:p-2.5',
              isToday ? 'shell' : isFuture ? 'border' : 'bg-muted',
            )
            return (
              <li key={date}>
                {isFuture ? (
                  <div className={cell} aria-label={formatDate(date, language)}>
                    {content}
                  </div>
                ) : (
                  <Link
                    to={`/transactions?date=${date}`}
                    aria-label={formatDate(date, language)}
                    className={cn(cell, 'transition-shadow outline-none hover:ring-2 hover:ring-primary focus-visible:ring-3 focus-visible:ring-ring')}
                  >
                    {content}
                  </Link>
                )}
              </li>
            )
          })}
        </ol>
      </section>
      <p className="mt-3 text-xs text-muted-foreground">{t('transactions.transfersExcluded')}</p>
    </>
  )
}
