import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Money } from '@/components/money'
import { PageHeader } from '@/components/page-header'
import { EmptyNote, Section } from '@/components/section'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useCurrentProfile } from '@/features/profile/queries'
import { PendingOccurrenceList, templateTitle } from '@/features/recurring/pending-list'
import {
  useDeleteTemplate,
  usePendingOccurrences,
  useRecurringTemplates,
  useSetTemplateActive,
} from '@/features/recurring/queries'
import { TemplateDialog } from '@/features/recurring/template-dialog'
import { useLookups } from '@/features/transactions/lookups'
import { RecordTile } from '@/features/transactions/record-tile'
import { currentLanguage } from '@/i18n'
import type { RecurringTemplate } from '@/lib/database'
import { todayIn } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { formatDate } from '@/lib/format'
import { nextDueDate } from '@/lib/recurring'
import { cn } from '@/lib/utils'

export function RecurringPage() {
  const { t } = useTranslation()
  const profile = useCurrentProfile()
  const today = todayIn(profile.timezone)
  const language = currentLanguage()
  const lookups = useLookups()
  const templates = useRecurringTemplates()
  const pending = usePendingOccurrences(today)
  const setActive = useSetTemplateActive()
  const deleteTemplate = useDeleteTemplate()
  const [editing, setEditing] = useState<{ open: boolean; template: RecurringTemplate | null }>({ open: false, template: null })
  const [deleting, setDeleting] = useState<RecurringTemplate | null>(null)

  const list = templates.data ?? []
  const waiting = pending.data ?? []

  const schedule = (template: RecurringTemplate) => {
    const next = nextDueDate(template, today)
    const every = t('recurring.everyDay', { day: template.day_of_month })
    if (!template.is_active) return `${every}, ${t('recurring.paused')}`
    if (!next) return `${every}, ${t('recurring.ended')}`
    return `${every}, ${t('recurring.nextOn', { date: formatDate(next, language) })}`
  }

  return (
    <>
      <PageHeader
        title={t('nav.recurring')}
        actions={
          <Button onClick={() => setEditing({ open: true, template: null })}>
            <Plus />
            <span className="hidden sm:inline">{t('recurring.addTitle')}</span>
          </Button>
        }
      />

      <Section className="mt-8 lg:mt-12" title={t('recurring.waitingHeading', { count: waiting.length })} description={t('recurring.waitingBody')}>
        {pending.isPending ? (
          <div className="mt-3 flex flex-col gap-2">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : waiting.length === 0 ? (
          <EmptyNote>{t('recurring.nothingWaiting')}</EmptyNote>
        ) : (
          <div className="mt-3">
            <PendingOccurrenceList occurrences={waiting} />
          </div>
        )}
      </Section>

      <Section className="mt-12" title={t('recurring.templatesHeading', { count: list.length })}>
        {templates.isPending ? (
          <div className="mt-3 flex flex-col gap-2">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : list.length === 0 ? (
          <EmptyNote
            action={
              <Button size="sm" onClick={() => setEditing({ open: true, template: null })}>
                <Plus />
                {t('recurring.addTitle')}
              </Button>
            }
          >
            {t('recurring.noTemplates')}
          </EmptyNote>
        ) : (
          <ul className="-mx-2 mt-3 border-b">
            {list.map((template) => {
              const title = templateTitle(template, lookups)
              return (
                <li key={template.id} className="list-row">
                  <span aria-hidden="true" className={cn('figure w-9 shrink-0 text-center text-[1.75rem] leading-none', !template.is_active && 'text-muted-foreground')}>
                    {template.day_of_month}
                  </span>
                  <RecordTile type={template.type} categoryId={template.category_id} lookups={lookups} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{title}</p>
                    <p className="text-[13px] text-muted-foreground">{schedule(template)}</p>
                  </div>
                  <Money
                    amount={template.amount}
                    tone={template.is_active ? template.type : 'muted'}
                    signed
                    className="figure hidden text-lg sm:inline"
                  />
                  <Switch
                    checked={template.is_active}
                    aria-label={t('recurring.activeFor', { name: title })}
                    onCheckedChange={(active) =>
                      setActive.mutate(
                        { id: template.id, active },
                        { onError: (error) => toast.error(errorMessage(error, t)) },
                      )
                    }
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={t('common.actionsFor', { name: title })}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setEditing({ open: true, template })}>
                        <Pencil />
                        {t('common.edit')}
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(template)}>
                        <Trash2 />
                        {t('common.delete')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              )
            })}
          </ul>
        )}
      </Section>

      <TemplateDialog
        open={editing.open}
        onOpenChange={(open) => setEditing((current) => ({ ...current, open }))}
        template={editing.template}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t('recurring.deleteTitle')}
        description={t('recurring.deleteBody')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={async () => {
          if (!deleting) return
          try {
            await deleteTemplate.mutateAsync(deleting.id)
            toast.success(t('recurring.deleted'))
          } catch (error) {
            toast.error(errorMessage(error, t))
            throw error
          }
        }}
      />
    </>
  )
}
