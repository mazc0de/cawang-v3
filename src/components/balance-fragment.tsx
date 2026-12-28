import { Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Money } from '@/components/money'
import { ACCOUNT_TYPE_ICONS } from '@/features/accounts/account-types'
import type { AccountType } from '@/lib/database'

// Sample data for the public pages. Totals are computed from the rows so they always agree.
const SAMPLE_ACCOUNTS: Array<{ name: string; type: AccountType; balance: number }> = [
  { name: 'BCA', type: 'bank', balance: 4_250_000 },
  { name: 'GoPay', type: 'ewallet', balance: 380_000 },
  { name: 'Dompet', type: 'cash', balance: 150_000 },
]
const SAMPLE_LOCKED = 650_000

/** A real piece of the app's interface, filled with sample money, for the auth and landing pages. */
export function BalanceFragment() {
  const { t } = useTranslation()
  const total = SAMPLE_ACCOUNTS.reduce((sum, account) => sum + account.balance, 0)
  const available = total - SAMPLE_LOCKED

  return (
    <figure className="w-full max-w-[560px]">
      <p className="text-[15px] font-semibold">{t('money.availableBalance')}</p>
      <Money amount={available} className="figure block text-[clamp(4rem,7.4vw,6.5rem)] leading-none font-extrabold tracking-[-0.03em]" />
      <p className="mt-3 text-[15px]">
        {t('money.totalBalance')} <Money amount={total} className="font-bold" />
      </p>
      <ul className="mt-10 border-b">
        {SAMPLE_ACCOUNTS.map((account) => {
          const Icon = ACCOUNT_TYPE_ICONS[account.type]
          return (
            <li key={account.name} className="flex h-14 items-center gap-3 border-t">
              <Icon className="size-5" strokeWidth={1.75} />
              <span className="flex-1 text-base font-semibold">{account.name}</span>
              <Money amount={account.balance} className="figure text-xl" />
            </li>
          )
        })}
        <li className="flex h-14 items-center gap-3 border-t text-locked">
          <Lock className="size-5" strokeWidth={1.75} />
          <span className="flex-1 text-base font-semibold">{t('money.lockedFunds')}</span>
          <Money amount={SAMPLE_LOCKED} className="figure text-xl" />
        </li>
      </ul>
      <figcaption className="mt-4 text-[13px] text-muted-foreground">{t('fragment.caption')}</figcaption>
    </figure>
  )
}
