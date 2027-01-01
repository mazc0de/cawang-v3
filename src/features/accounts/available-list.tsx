import { useTranslation } from 'react-i18next'
import { Money } from '@/components/money'
import { useAmountVisibility } from '@/providers/amount-visibility'
import { useAccountBalances, useActiveAccounts } from './queries'

/** Available Balance per active Account, savings left out; a negative one is the only red figure. */
export function AvailableBalanceList({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { data: active = [] } = useActiveAccounts()
  const accounts = active.filter((account) => !account.is_savings)
  const { data: balances } = useAccountBalances()
  const { isHidden } = useAmountVisibility()
  return (
    <section className={className} aria-labelledby="available-by-account">
      <h2 id="available-by-account" className="section-title">
        {t('money.availableBalance')}
      </h2>
      <ul className="mt-3 border-b">
        {accounts.map((account) => {
          const available = balances?.get(account.id)?.available_balance ?? account.initial_balance
          const privacyKey = `account:${account.id}`
          return (
            <li key={account.id} className="flex h-11 items-center justify-between gap-3 border-t text-[15px]">
              <span className="truncate text-muted-foreground">{account.name}</span>
              <Money amount={available} privacyKey={privacyKey} tone={available < 0 && !isHidden(privacyKey) ? 'expense' : 'default'} className="figure text-lg" />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
