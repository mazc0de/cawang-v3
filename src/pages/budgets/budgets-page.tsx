import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Money } from '@/components/money'
import { PageHeader } from '@/components/page-header'
import { Section } from '@/components/section'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { BudgetDialog } from '@/features/budgets/budget-dialog'
import { CycleSummary } from '@/features/budgets/cycle-summary'
import { PendingSwatch, PlanBar } from '@/features/budgets/plan-bar'
import { type BudgetProgress, useBudgetProgress, useDeleteBudget } from '@/features/budgets/queries'
import { BudgetStatusPill } from '@/features/budgets/status-pill'
import { CategoryTile } from '@/features/categories/category-tile'
import { useCategories } from '@/features/categories/queries'
import { CycleNavigator } from '@/features/cycle/cycle-navigator'
import { useCurrentCycle } from '@/features/cycle/use-cycle'
import type { Budget } from '@/lib/database'
import { shiftCycle } from '@/lib/cycle'
import { errorMessage } from '@/lib/errors'

function BudgetRow({ row, onEdit, onDelete }: { row: BudgetProgress; onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation()
  const left = row.budget.amount - row.spent
  const name = row.category?.name ?? '—'
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-t px-2 py-5 lg:grid-cols-[auto_minmax(0,11rem)_minmax(0,1fr)_10.5rem_auto]">
      <CategoryTile icon={row.category?.icon ?? 'tag'} color={row.category?.color ?? 'slate'} />
      <div className="min-w-0">
        <h3 className="truncate text-base font-semibold">{name}</h3>
        <BudgetStatusPill status={row.status} />
      </div>
      <div className="col-span-3 row-start-2 lg:col-span-1 lg:row-start-auto">
        <PlanBar limit={row.budget.amount} spent={row.spent} pending={row.pending} status={row.status} className="h-5" />
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
          <span>
            {t('budgets.spent')} <Money amount={row.spent} className="text-foreground" /> {t('budgets.ofLimit')} <Money amount={row.budget.amount} className="text-foreground" />
          </span>
          {row.pending > 0 && (
            <span className="inline-flex items-center gap-1.5 text-locked">
              <PendingSwatch />
              {t('budgets.pendingSafePay')} <Money amount={row.pending} />
            </span>
          )}
        </div>
      </div>
      <div className="col-span-3 row-start-3 flex items-baseline gap-2 lg:col-span-1 lg:row-start-auto lg:block lg:text-right">
        <Money amount={Math.abs(left)} tone={left < 0 ? 'expense' : 'default'} className="figure text-[1.75rem] leading-8" />
        <p className="text-[13px] text-muted-foreground">{left < 0 ? t('budgets.overBy', { amount: '' }) : t('budgets.left')}</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" className="col-start-3 row-start-1 text-muted-foreground lg:col-start-5" aria-label={t('common.actionsFor', { name })}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onEdit}>
            <Pencil />
            {t('common.edit')}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2 />
            {t('common.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}

export function BudgetsPage() {
  const { t } = useTranslation()
  const current = useCurrentCycle()
  const [offset, setOffset] = useState(0)
  const cycle = shiftCycle(current.cycle, current.startDay, offset)
  const progress = useBudgetProgress(cycle, current.timezone)
  const { data: categories = [] } = useCategories()
  const deleteBudget = useDeleteBudget()
  const [editing, setEditing] = useState<{ open: boolean; budget: Budget | null }>({ open: false, budget: null })
  const [deleting, setDeleting] = useState<BudgetProgress | null>(null)

  const rows = progress.data ?? []
  const budgeted = new Set(rows.map((row) => row.budget.category_id))
  const unbudgeted = categories.filter((category) => category.type === 'expense' && !category.archived_at && !budgeted.has(category.id))
  const dialogCategories = editing.budget
    ? categories.filter((category) => category.id === editing.budget?.category_id)
    : unbudgeted

  return (
    <>
      <PageHeader
        title={t('nav.budgets')}
        actions={
          <Button onClick={() => setEditing({ open: true, budget: null })} disabled={unbudgeted.length === 0}>
            <Plus />
            <span className="hidden sm:inline">{t('budgets.addTitle')}</span>
          </Button>
        }
      />
      <div className="mt-4">
        <CycleNavigator cycle={cycle} offset={offset} onOffsetChange={setOffset} />
      </div>

      {progress.isPending ? (
        <div className="mt-8 flex flex-col gap-3">
          <Skeleton className="h-32" />
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-10 flex max-w-xl flex-col items-start gap-3">
          <p className="section-title">{t('budgets.emptyTitle')}</p>
          <p className="text-[15px] text-muted-foreground">{t('budgets.emptyBody')}</p>
          <Button className="mt-2" onClick={() => setEditing({ open: true, budget: null })} disabled={unbudgeted.length === 0}>
            <Plus />
            {t('budgets.addTitle')}
          </Button>
        </div>
      ) : (
        <>
          <section className="mt-8" aria-label={t('budgets.summary')}>
            <CycleSummary rows={rows} />
          </section>
          <Section className="mt-12" title={t('budgets.listHeading', { count: rows.length })}>
            <ul className="-mx-2 mt-3 border-b">
              {rows.map((row) => (
                <BudgetRow
                  key={row.budget.id}
                  row={row}
                  onEdit={() => setEditing({ open: true, budget: row.budget })}
                  onDelete={() => setDeleting(row)}
                />
              ))}
            </ul>
          </Section>
        </>
      )}

      {unbudgeted.length > 0 && rows.length > 0 && (
        <p className="mt-6 text-sm text-muted-foreground">
          {t('budgets.withoutBudget')} {unbudgeted.map((category) => category.name).join(', ')}
        </p>
      )}

      <BudgetDialog
        open={editing.open}
        onOpenChange={(open) => setEditing((value) => ({ ...value, open }))}
        budget={editing.budget}
        categories={dialogCategories}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t('budgets.deleteTitle', { name: deleting?.category?.name ?? '' })}
        description={t('budgets.deleteBody')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={async () => {
          if (!deleting) return
          try {
            await deleteBudget.mutateAsync(deleting.budget.id)
            toast.success(t('budgets.deleted'))
          } catch (error) {
            toast.error(errorMessage(error, t))
            throw error
          }
        }}
      />
    </>
  )
}
