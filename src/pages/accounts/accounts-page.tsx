import { Archive, ArchiveRestore, Lock, MoreHorizontal, Pencil, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Money } from '@/components/money'
import { PageHeader } from '@/components/page-header'
import { EmptyNote, Section, Stat } from '@/components/section'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { AccountForm } from '@/features/accounts/account-form'
import { ACCOUNT_TYPE_ICONS } from '@/features/accounts/account-types'
import {
  useAccountBalances,
  useAccounts,
  useDeleteAccount,
  useSetAccountArchived,
} from '@/features/accounts/queries'
import { summarizeBalances } from '@/lib/balances'
import type { Account, AccountBalance } from '@/lib/database'
import { errorMessage } from '@/lib/errors'
import { AmountToggle } from '@/components/amount-toggle'
import { useAmountVisibility } from '@/providers/amount-visibility'

type Pending = { kind: 'delete'; account: Account } | null

function AccountRow({
  account,
  balance,
  onEdit,
  onArchive,
  onDelete,
}: {
  account: Account
  balance: AccountBalance | undefined
  onEdit: () => void
  onArchive: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  const { isHidden } = useAmountVisibility()
  const Icon = ACCOUNT_TYPE_ICONS[account.type]
  const current = balance?.balance ?? account.initial_balance
  const locked = balance?.locked_funds ?? 0
  const available = balance?.available_balance ?? current
  const privacyKey = `account:${account.id}`
  // A hidden balance must not give away that it is below zero.
  const isNegative = current < 0 && !isHidden(privacyKey)

  return (
    <li className="list-row flex-wrap py-4 md:flex-nowrap">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
        <Icon className="size-[18px]" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-base font-semibold">{account.name}</h3>
        <p className="text-[13px] text-muted-foreground">{t(`accountTypes.${account.type}`)}{account.is_savings && `, ${t('money.savings').toLocaleLowerCase()}`}</p>
      </div>
      {/* On phones the figures take their own line under the name. */}
      <div className="order-last w-full pl-13 md:order-none md:w-auto md:pl-0 md:text-right">
        <p className="text-[13px] text-muted-foreground">{account.is_savings ? t('money.savings') : t('money.availableBalance')}</p>
        <Money amount={available} privacyKey={privacyKey} tone={available < 0 && !isHidden(privacyKey) ? 'expense' : 'default'} className="figure block text-[1.75rem] leading-8" />
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground md:justify-end">
          {locked > 0 && (
            <>
              <span>
                {t('money.accountBalance')} <Money amount={current} privacyKey={privacyKey} />
              </span>
              <span className="inline-flex items-center gap-1 text-locked">
                <Lock className="size-3.5" />
                {t('money.lockedFunds')} <Money amount={locked} privacyKey={privacyKey} />
              </span>
            </>
          )}
          {isNegative && (
            <span className="inline-flex items-center gap-1 text-expense">
              <TriangleAlert className="size-3.5" />
              {t('accounts.negativeWarning')}
            </span>
          )}
        </p>
      </div>
      <div className="flex items-center">
        <AmountToggle privacyKey={privacyKey} name={account.name} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={t('common.actionsFor', { name: account.name })}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil />
              {t('common.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onArchive}>
              <Archive />
              {t('common.archive')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              <Trash2 />
              {t('common.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  )
}

export function AccountsPage() {
  const { t } = useTranslation()
  const accounts = useAccounts()
  const { data: balances } = useAccountBalances()
  const setArchived = useSetAccountArchived()
  const deleteAccount = useDeleteAccount()
  const [form, setForm] = useState<{ open: boolean; account?: Account }>({ open: false })
  const [pending, setPending] = useState<Pending>(null)

  const all = accounts.data ?? []
  const active = all.filter((account) => !account.archived_at)
  const archived = all.filter((account) => account.archived_at)
  const totals = summarizeBalances(active, balances)
  const hasSavings = active.some((account) => account.is_savings)

  const archive = (account: Account, value: boolean) =>
    setArchived.mutate(
      { id: account.id, archived: value },
      {
        onSuccess: () => toast.success(value ? t('accounts.archived', { name: account.name }) : t('accounts.restored', { name: account.name })),
        onError: (error) => toast.error(errorMessage(error, t)),
      },
    )

  return (
    <>
      <PageHeader
        title={t('nav.accounts')}
        actions={
          <Button onClick={() => setForm({ open: true })}>
            <Plus />
            <span className="hidden sm:inline">{t('onboarding.addAccount')}</span>
          </Button>
        }
      />

      <section className="mt-8 flex flex-wrap items-end gap-x-14 gap-y-5 lg:mt-12" aria-label={t('money.totalBalance')}>
        <Stat
          size="lg"
          label={
            <>
              {t('money.totalBalance')}
              <AmountToggle privacyKey="summary" name={t('money.totalBalance')} className="-my-1.5" />
            </>
          }
        >
          {accounts.isPending ? <Skeleton className="h-14 w-56" /> : <Money amount={totals.total} privacyKey="summary" />}
        </Stat>
        <Stat label={t('money.availableBalance')}>
          <Money amount={totals.available} privacyKey="summary" />
        </Stat>
        <Stat label={t('money.lockedFunds')}>
          <Money amount={totals.locked} privacyKey="summary" tone={totals.locked ? 'locked' : 'muted'} />
        </Stat>
        {hasSavings && (
          <Stat label={t('money.savings')}>
            <Money amount={totals.savings} privacyKey="summary" />
          </Stat>
        )}
      </section>

      <Section className="mt-12" title={t('accounts.activeHeading', { count: active.length })}>
        {accounts.isPending ? (
          <div className="mt-3 flex flex-col gap-2">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-[72px]" />
            ))}
          </div>
        ) : active.length === 0 ? (
          <EmptyNote>{t('accounts.empty')}</EmptyNote>
        ) : (
          <ul className="-mx-2 mt-3 border-b">
            {active.map((account) => (
              <AccountRow
                key={account.id}
                account={account}
                balance={balances?.get(account.id)}
                onEdit={() => setForm({ open: true, account })}
                onArchive={() => archive(account, true)}
                onDelete={() => setPending({ kind: 'delete', account })}
              />
            ))}
          </ul>
        )}
      </Section>

      {archived.length > 0 && (
        <Section className="mt-12" title={t('accounts.archivedHeading', { count: archived.length })} description={t('accounts.archivedBody')}>
          <ul className="-mx-2 mt-3 border-b">
            {archived.map((account) => {
              const Icon = ACCOUNT_TYPE_ICONS[account.type]
              return (
                <li key={account.id} className="list-row">
                  <Icon className="mx-2.5 size-5 text-muted-foreground" strokeWidth={1.75} />
                  <span className="min-w-0 flex-1 truncate text-[15px] text-muted-foreground">{account.name}</span>
                  <Button variant="ghost" size="sm" onClick={() => archive(account, false)}>
                    <ArchiveRestore />
                    {t('common.unarchive')}
                  </Button>
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      <Dialog open={form.open} onOpenChange={(open) => setForm((current) => ({ ...current, open }))}>
        <DialogContent className="sm:max-w-lg sm:p-6">
          <DialogHeader>
            <DialogTitle>{form.account ? t('accounts.editTitle') : t('onboarding.addAccount')}</DialogTitle>
            <DialogDescription className="sr-only">{t('onboarding.accountsBody')}</DialogDescription>
          </DialogHeader>
          {form.open && (
            <AccountForm
              key={form.account?.id ?? 'new'}
              account={form.account}
              onSaved={() => {
                if (form.account) setForm({ open: false })
                else toast.success(t('common.saved'))
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pending?.kind === 'delete'}
        onOpenChange={(open) => !open && setPending(null)}
        title={t('accounts.deleteTitle', { name: pending?.account.name ?? '' })}
        description={t('accounts.deleteBody')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={async () => {
          if (!pending) return
          try {
            await deleteAccount.mutateAsync(pending.account.id)
            toast.success(t('accounts.deleted', { name: pending.account.name }))
          } catch (error) {
            toast.error(errorMessage(error, t))
            throw error
          }
        }}
      />
    </>
  )
}
