import { format } from 'date-fns'
import { type CSSProperties, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { currentLanguage } from '@/i18n'
import type { Cycle } from '@/lib/cycle'
import type { Transaction } from '@/lib/database'
import { addDays, diffInDays, type IsoDate, isoDateToLocalDate, zonedParts } from '@/lib/dates'
import { dateLocale, formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

interface CycleStripProps {
  cycle: Cycle
  today: IsoDate
  transactions: Transaction[]
  timezone: string
  /** Due Dates of pending Safe-Pays; those days carry a gold coin. */
  dueDates: ReadonlySet<IsoDate>
  /** What each remaining day can spend; drawn as a pale block on today and every day after it. */
  allowance: number
  /** Days up to today open their Transactions; off for the sample strip on the landing page. */
  linkDays?: boolean
  className?: string
}

/**
 * The Cycle from payday to payday. Days gone by stand as tall as what was spent, days to come as
 * tall as what each may still spend, both on one scale, and the next payday closes the row as a
 * solid wall. Days up to today open that date's Transactions. The row scrolls itself so today
 * sits in view.
 */
export function CycleStrip({ cycle, today, transactions, timezone, dueDates, allowance, linkDays = true, className }: CycleStripProps) {
  const { t } = useTranslation()
  const language = currentLanguage()
  const listRef = useRef<HTMLOListElement>(null)
  const todayRef = useRef<HTMLLIElement>(null)

  const days = Array.from({ length: diffInDays(cycle.end, cycle.start) + 1 }, (_, index) => addDays(cycle.start, index))
  const spent = new Map<IsoDate, number>()
  for (const row of transactions) {
    if (row.type !== 'expense') continue
    const date = zonedParts(row.occurred_at, timezone).date
    spent.set(date, (spent.get(date) ?? 0) + row.amount)
  }
  const tallest = Math.max(1, allowance, ...spent.values())
  // Square-root ramp: one big payday bill would otherwise flatten every ordinary day to a stub.
  const heightOf = (amount: number) => (amount > 0 ? `${Math.max(4, Math.sqrt(amount / tallest) * 100)}%` : '0%')
  const nextPayday = addDays(cycle.end, 1)

  useLayoutEffect(() => {
    const list = listRef.current
    const cell = todayRef.current
    if (!list || !cell) return
    // A third of the row behind today, two thirds ahead: what is left matters more than what is gone.
    list.scrollLeft = cell.offsetLeft - list.clientWidth / 3
  }, [today, cycle.start])

  return (
    <ol
      ref={listRef}
      aria-label={t('dashboard.stripLabel')}
      className={cn('relative flex gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', className)}
    >
      {days.map((date, index) => {
        const local = isoDateToLocalDate(date)
        const isToday = date === today
        const isPayday = date === cycle.start
        const isFuture = date > today
        const amount = spent.get(date) ?? 0
        const due = dueDates.has(date)
        const label = [formatDate(date, language), isPayday && t('dashboard.payday'), due && t('dashboard.safePayDue')]
          .filter(Boolean)
          .join(', ')

        const body = (
          <>
            <span className="relative flex h-24 w-full items-end sm:h-36" aria-hidden="true">
              {date >= today && (
                <span
                  className="day-rise absolute inset-x-0 bottom-0 rounded-[5px] bg-white/70 transition-[height] duration-300 dark:bg-white/15"
                  style={{ height: heightOf(allowance) }}
                />
              )}
              {amount > 0 ? (
                <span
                  className="day-rise relative w-full rounded-[5px] bg-strip-spend transition-[height] duration-300"
                  style={{ height: heightOf(amount) }}
                />
              ) : (
                date < today && <span className="h-[3px] w-full rounded-full bg-foreground/25" />
              )}
              {due && (
                <span className="absolute bottom-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full border-2 border-[#4d3800] bg-gold" />
              )}
            </span>
            <span
              className={cn(
                'figure mt-1.5 inline-flex h-7 w-full items-center justify-center rounded-[5px] text-lg',
                isToday && 'bg-primary text-primary-foreground',
                isPayday && !isToday && 'ring-2 ring-primary ring-inset',
              )}
            >
              {local.getDate()}
            </span>
            <span className={cn('mt-1 text-[11px] leading-none whitespace-nowrap', isToday ? 'font-bold' : 'text-muted-foreground')}>
              {isToday ? t('dashboard.today') : format(local, 'EEE', { locale: dateLocale(language) })}
            </span>
          </>
        )

        const cellClass = 'flex w-full flex-col items-center rounded-[5px] pb-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/60'

        return (
          <li
            key={date}
            ref={isToday ? todayRef : undefined}
            className={cn('w-8 shrink-0 xl:w-auto xl:min-w-0 xl:flex-1', isToday && 'w-12 xl:min-w-12')}
            style={{ '--day': index } as CSSProperties}
          >
            {isFuture || !linkDays ? (
              <div className={cellClass} aria-label={label} aria-current={isToday ? 'date' : undefined} role="img">
                {body}
              </div>
            ) : (
              <Link
                to={`/transactions?date=${date}`}
                aria-label={t('dashboard.stripDay', { date: label })}
                aria-current={isToday ? 'date' : undefined}
                className={cn(cellClass, 'transition-colors hover:bg-foreground/8')}
              >
                {body}
              </Link>
            )}
          </li>
        )
      })}
      {/* The next payday closes the row, so "N days to payday" reads as distance, not only as text. */}
      <li className="w-12 shrink-0" style={{ '--day': days.length } as CSSProperties}>
        <div role="img" aria-label={`${formatDate(nextPayday, language)}, ${t('dashboard.nextPayday')}`} className="flex flex-col items-center">
          <span className="day-rise flex h-24 w-full items-center justify-center rounded-[5px] bg-primary text-primary-foreground sm:h-36">
            <span className="display rotate-180 text-[1.375rem] [writing-mode:vertical-rl] sm:text-[1.75rem]">{t('dashboard.payday')}</span>
          </span>
          <span className="figure mt-1.5 inline-flex h-7 items-center text-lg">{isoDateToLocalDate(nextPayday).getDate()}</span>
          <span className="mt-1 text-[11px] leading-none text-muted-foreground">
            {format(isoDateToLocalDate(nextPayday), 'EEE', { locale: dateLocale(language) })}
          </span>
        </div>
      </li>
    </ol>
  )
}

/** What the strip's three marks mean. */
export function CycleStripLegend({ className }: { className?: string }) {
  const { t } = useTranslation()
  const item = 'inline-flex items-center gap-2'
  return (
    <div className={cn('flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted-foreground', className)}>
      <span className={item}>
        <span aria-hidden="true" className="h-3.5 w-2.5 rounded-[3px] bg-strip-spend" />
        {t('dashboard.spendingBar')}
      </span>
      <span className={item}>
        <span aria-hidden="true" className="h-3.5 w-2.5 rounded-[3px] bg-white/70 dark:bg-white/15" />
        {t('dashboard.allowanceLegend')}
      </span>
      <span className={item}>
        <span aria-hidden="true" className="size-3 rounded-full border-2 border-[#4d3800] bg-gold" />
        {t('dashboard.safePayDue')}
      </span>
    </div>
  )
}
