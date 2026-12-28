import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Money } from '@/components/money'
import { Button } from '@/components/ui/button'
import { useCurrentProfile } from '@/features/profile/queries'
import { type Lookups, recordTitle, useLookups } from '@/features/transactions/lookups'
import { RecordTile } from '@/features/transactions/record-tile'
import { currentLanguage } from '@/i18n'
import type { RecurringTemplate } from '@/lib/database'
import { diffInDays, todayIn } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ConfirmOccurrenceDialog } from './confirm-occurrence-dialog'
import { type PendingOccurrence, useSkipOccurrence } from './queries'

export function templateTitle(template: RecurringTemplate, lookups: Lookups): string {
  return template.note || recordTitle(template, lookups)
}

/** Occurrences waiting for Confirm or Skip, each with both actions on its row; `stacked` puts them under it in a narrow column. */
export function PendingOccurrenceList({ occurrences, stacked = false }: { occurrences: PendingOccurrence[]; stacked?: boolean }) {
  const { t } = useTranslation()
  const profile = useCurrentProfile()
  const today = todayIn(profile.timezone)
  const lookups = useLookups()
  const skip = useSkipOccurrence()
  const [confirming, setConfirming] = useState<PendingOccurrence | null>(null)

  return (
    <>
      <ul className="-mx-2 border-b">
        {occurrences.map((occurrence) => {
          const { template } = occurrence
          const late = diffInDays(today, occurrence.dueDate)
          return (
            <li key={`${template.id}-${occurrence.period}`} className={cn('list-row flex-wrap', !stacked && 'sm:flex-nowrap')}>
              <RecordTile type={template.type} categoryId={template.category_id} lookups={lookups} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{templateTitle(template, lookups)}</p>
                <p className="text-[13px] text-muted-foreground">
                  {t('recurring.dueOn', { date: formatDate(occurrence.dueDate, currentLanguage()) })}
                  {late > 0 && <span className="text-expense">, {t('recurring.daysLate', { count: late })}</span>}
                </p>
              </div>
              <Money amount={template.amount} tone={template.type} signed className="figure text-lg" />
              <div className={cn('flex w-full justify-end gap-1', !stacked && 'sm:w-auto')}>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-muted-foreground"
                  disabled={skip.isPending}
                  onClick={() =>
                    skip.mutate(
                      { templateId: template.id, period: occurrence.period },
                      {
                        onSuccess: () => toast.success(t('recurring.skipped')),
                        onError: (error) => toast.error(errorMessage(error, t)),
                      },
                    )
                  }
                >
                  {t('recurring.skip')}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setConfirming(occurrence)}>
                  {t('recurring.confirm')}
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      <ConfirmOccurrenceDialog
        occurrence={confirming}
        title={confirming ? templateTitle(confirming.template, lookups) : ''}
        onOpenChange={(open) => !open && setConfirming(null)}
      />
    </>
  )
}
