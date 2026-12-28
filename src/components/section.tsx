import { type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'

interface SectionProps {
  title: ReactNode
  description?: ReactNode
  /** A link or control on the heading's line. */
  action?: ReactNode
  className?: string
  children: ReactNode
}

/** A titled part of a page, set straight on the sheet: the heading and the rows' rules hold it together, not a box. */
export function Section({ title, description, action, className, children }: SectionProps) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cn('min-w-0', className)}>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={id} className="section-title">
          {title}
        </h2>
        {action}
      </div>
      {description && <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">{description}</p>}
      {children}
    </section>
  )
}

/** What a list shows when it has nothing: a sentence, and the way out when there is one. */
export function EmptyNote({ action, className, children }: { action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn('mt-3 flex flex-col items-start gap-3 rounded-lg bg-muted px-4 py-4 sm:flex-row sm:items-center sm:justify-between', className)}>
      <p className="max-w-[60ch] text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  )
}

/** A labelled amount. `size` follows how much the figure matters on its page. */
export function Stat({ label, size = 'md', className, children }: { label: ReactNode; size?: 'md' | 'lg'; className?: string; children: ReactNode }) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex min-h-5 items-center gap-1.5 text-sm text-muted-foreground">{label}</div>
      <div className={cn('figure mt-0.5', size === 'lg' ? 'text-[2.75rem] leading-[1.1] sm:text-[3.5rem]' : 'text-[1.625rem] leading-8')}>{children}</div>
    </div>
  )
}
