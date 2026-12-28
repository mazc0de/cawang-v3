import { LogOut, Menu, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { Wordmark } from '@/components/brand-mark'
import { HeaderUtilities } from '@/components/header/header-utilities'
import { OfflineBanner } from '@/components/offline-banner'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useUser } from '@/providers/auth-provider'
import { MORE_ITEMS, NAV, type NavItem, SETUP_ITEMS, TOP_ITEMS } from './nav-items'
import { APP_VERSION_LABEL } from '@/lib/version'
import { InstallAppMenuItem } from '@/features/install/install-app'

function useSignOut() {
  const navigate = useNavigate()
  return async () => {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }
}

function TopLink({ item }: { item: NavItem }) {
  const { t } = useTranslation()
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        cn(
          'inline-flex h-9 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 xl:px-3.5',
          isActive ? 'bg-foreground text-(--shell)' : 'hover:bg-accent',
        )
      }
    >
      {t(item.label)}
    </NavLink>
  )
}

/** Setup screens, install and sign-out, behind the user's initial. */
function AccountMenu() {
  const { t } = useTranslation()
  const user = useUser()
  const signOut = useSignOut()
  const [open, setOpen] = useState(false)
  const row =
    'flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50'
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={t('nav.accountMenu')}
        className="ml-1.5 inline-flex size-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground uppercase outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {user.email?.[0] ?? '?'}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 gap-0 p-2">
        <p className="truncate px-3 pt-1.5 pb-2 text-sm text-muted-foreground">{user.email}</p>
        {[...SETUP_ITEMS, NAV.settings].map((item) => (
          <NavLink key={item.to} to={item.to} onClick={() => setOpen(false)} className={({ isActive }) => cn(row, isActive && 'bg-muted')}>
            <item.icon className="size-4 text-muted-foreground" strokeWidth={1.75} />
            {t(item.label)}
          </NavLink>
        ))}
        {/* The menu stays open: closing it would unmount the iOS steps dialog. */}
        <InstallAppMenuItem className={row} iconClassName="size-4 text-muted-foreground" />
        <button type="button" onClick={signOut} className={row}>
          <LogOut className="size-4 text-muted-foreground" strokeWidth={1.75} />
          {t('common.signOut')}
        </button>
        <p className="px-3 pt-2 pb-1 text-xs text-muted-foreground">{t('app.versionShort', { version: APP_VERSION_LABEL })}</p>
      </PopoverContent>
    </Popover>
  )
}

function TopBar() {
  const { t } = useTranslation()
  return (
    <header className="shell sticky top-0 z-30">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-4 px-4 sm:px-6 lg:h-16 lg:px-10">
        <Link to="/dashboard" className="shrink-0 rounded-lg">
          <Wordmark />
        </Link>
        <nav aria-label={t('nav.mainMenu')} className="hidden flex-1 items-center lg:flex xl:gap-0.5 xl:pl-4">
          {TOP_ITEMS.map((item) => (
            <TopLink key={item.to} item={item} />
          ))}
        </nav>
        <div className="ml-auto flex items-center">
          <HeaderUtilities compact />
          <div className="hidden lg:block">
            <AccountMenu />
          </div>
        </div>
      </div>
    </header>
  )
}

function BottomNav() {
  const { t } = useTranslation()
  const signOut = useSignOut()
  const [moreOpen, setMoreOpen] = useState(false)

  const cell = 'flex flex-col items-center justify-center gap-1 rounded-full text-[11px] font-medium leading-none outline-none focus-visible:ring-3 focus-visible:ring-ring'
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(cell, isActive ? 'font-bold text-dock-foreground' : 'text-dock-muted')

  return (
    <nav
      aria-label={t('nav.mainMenu')}
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-full bg-dock px-2 shadow-[0_10px_28px_-8px_rgb(33_17_47/0.55)] lg:hidden"
    >
      <div className="grid h-16 grid-cols-5">
        <NavLink to={NAV.dashboard.to} className={linkClass}>
          <NAV.dashboard.icon className="size-5" strokeWidth={1.75} />
          {t(NAV.dashboard.label)}
        </NavLink>
        <NavLink to={NAV.transactions.to} className={linkClass}>
          <NAV.transactions.icon className="size-5" strokeWidth={1.75} />
          {t(NAV.transactions.label)}
        </NavLink>
        <div className="flex items-center justify-center">
          <Link
            to="/transactions?new=1"
            aria-label={t('nav.addTransaction')}
            className="inline-flex size-12 items-center justify-center rounded-full bg-[#d9c7fa] text-[#21112f] transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring active:scale-95"
          >
            <Plus className="size-6" strokeWidth={2.25} />
          </Link>
        </div>
        <NavLink to={NAV.calendar.to} className={linkClass}>
          <NAV.calendar.icon className="size-5" strokeWidth={1.75} />
          {t(NAV.calendar.label)}
        </NavLink>
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger className={cn(cell, 'text-dock-muted')}>
            <Menu className="size-5" strokeWidth={1.75} />
            {t('nav.more')}
          </SheetTrigger>
          <SheetContent
            side="bottom"
            className="rounded-t-(--radius-card) pb-[calc(env(safe-area-inset-bottom)+1rem)]"
            onOpenAutoFocus={(event) => event.preventDefault()}
          >
            <SheetHeader>
              <SheetTitle>{t('nav.more')}</SheetTitle>
              <SheetDescription className="sr-only">{t('nav.mainMenu')}</SheetDescription>
            </SheetHeader>
            <ul className="grid grid-cols-2 gap-1 px-4">
              {MORE_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex h-12 items-center gap-3 rounded-lg px-3 text-[15px]',
                        isActive ? 'bg-muted font-medium' : 'hover:bg-muted',
                      )
                    }
                  >
                    <item.icon className="size-5 text-muted-foreground" strokeWidth={1.75} />
                    {t(item.label)}
                  </NavLink>
                </li>
              ))}
              {/* The sheet stays open: closing it would unmount the iOS steps dialog. */}
              <InstallAppMenuItem
                listItem
                className="flex h-12 w-full items-center gap-3 rounded-lg px-3 text-[15px] hover:bg-muted"
                iconClassName="size-5 text-muted-foreground"
              />
              <li>
                <button
                  type="button"
                  onClick={signOut}
                  className="flex h-12 w-full items-center gap-3 rounded-lg px-3 text-[15px] hover:bg-muted"
                >
                  <LogOut className="size-5 text-muted-foreground" strokeWidth={1.75} />
                  {t('common.signOut')}
                </button>
              </li>
            </ul>
            <p className="px-7 text-xs text-muted-foreground">{t('app.versionLine', { version: APP_VERSION_LABEL })}</p>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  )
}

export function AppShell() {
  return (
    <div className="min-h-svh">
      <TopBar />
      <OfflineBanner />
      {/* Clipped sideways so full-bleed bands never add a scrollbar's width. */}
      <main className="overflow-x-clip px-4 pt-6 pb-32 sm:px-6 lg:px-10 lg:pt-10 lg:pb-20">
        <div className="mx-auto max-w-[1200px]">
          <Outlet />
        </div>
      </main>
      <BottomNav />
    </div>
  )
}
