import { PiggyBank } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Money } from '@/components/money'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface SavingsNoteProps {
  /** Net amount moved into savings this Cycle. */
  saved: number
  /** Held for savings by pending Safe-Pays. */
  reserved: number
  hasSavingsAccount: boolean
  className?: string
}

/** What was saved this Cycle: a quiet line once there is something, a solid reminder while there is not. */
export function SavingsNote({ saved, reserved, hasSavingsAccount, className }: SavingsNoteProps) {
  const { t } = useTranslation()
  const done = saved > 0
  const action = !hasSavingsAccount
    ? { to: '/accounts', label: t('savings.createAccount') }
    : reserved > 0
      ? { to: '/safe-pay', label: t('savings.openSafePay') }
      : { to: '/transactions?new=savings', label: t('savings.save') }

  return (
    <section
      aria-label={t('money.savings')}
      className={cn(
        'flex flex-col gap-4 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5',
        done ? 'bg-brand-soft text-brand-ink' : 'bg-primary text-primary-foreground',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <PiggyBank aria-hidden="true" className={cn('shrink-0', done ? 'size-6' : 'size-8')} strokeWidth={1.75} />
        <div className="min-w-0">
          <p className={cn('font-semibold', done ? 'text-base' : 'text-lg')}>
            {done ? <Trans i18nKey="savings.saved" components={{ amount: <Money amount={saved} className="font-bold" /> }} /> : t('savings.none')}
          </p>
          {reserved > 0 ? (
            <p className="text-sm">
              <Trans i18nKey="savings.reserved" components={{ amount: <Money amount={reserved} className="font-semibold" /> }} />
            </p>
          ) : (
            !done && <p className="text-sm">{hasSavingsAccount ? t('savings.noneHint') : t('savings.noAccountHint')}</p>
          )}
        </div>
      </div>
      {!done && (
        <Button asChild variant="secondary" className="self-start sm:self-auto">
          <Link to={action.to}>{action.label}</Link>
        </Button>
      )}
    </section>
  )
}
