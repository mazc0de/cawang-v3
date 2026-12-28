import { cn } from '@/lib/utils'

/**
 * The Cawang logo: a C that is one Cycle, run from payday round to payday, with the salary's gold
 * coin in its opening. The ring takes `--logo-ring` so it holds on light, lilac and dark grounds.
 * public/favicon.svg is the same drawing on a violet ground.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="3 2 60 60" aria-hidden="true" className={cn('size-8 shrink-0', className)}>
      <path d="M46.85 17.15A21 21 0 1 0 46.85 46.85" fill="none" strokeWidth="12" style={{ stroke: 'var(--logo-ring, #4a1d80)' }} />
      <circle cx="53" cy="32" r="8" fill="#e9b21a" />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      translate="no"
      className={cn('inline-flex items-center gap-2 text-[22px] leading-none font-extrabold tracking-[-0.02em] [font-stretch:84%]', className)}
    >
      <BrandMark className="size-7" />
      Cawang
    </span>
  )
}
