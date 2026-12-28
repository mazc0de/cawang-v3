import { LanguageSwitch } from './language-switch'
import { NotificationBell } from './notification-bell'
import { ThemeToggle } from './theme-toggle'
import { GlobalAmountToggle } from '@/components/amount-toggle'
import { cn } from '@/lib/utils'

interface HeaderUtilitiesProps {
  /** Marks the signed-in app: adds the bell and the hide-amounts eye. */
  notifications?: boolean
  /** Between lg and xl the top bar's links need the room; language and theme are then in Settings. */
  compact?: boolean
}

export function HeaderUtilities({ notifications = true, compact = false }: HeaderUtilitiesProps) {
  return (
    <div className="flex items-center gap-0.5">
      {notifications && <GlobalAmountToggle />}
      {notifications && <NotificationBell />}
      <div className={cn('flex items-center gap-0.5', compact && 'lg:hidden xl:flex')}>
        <LanguageSwitch />
        <ThemeToggle />
      </div>
    </div>
  )
}
