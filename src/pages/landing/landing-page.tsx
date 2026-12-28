import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { AmountPresets } from '@/components/amount-presets'
import { Wordmark } from '@/components/brand-mark'
import { LanguageSwitch } from '@/components/header/language-switch'
import { ThemeToggle } from '@/components/header/theme-toggle'
import { Money } from '@/components/money'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { CategoryTile } from '@/features/categories/category-tile'
import { CycleDayPicker } from '@/features/cycle/cycle-day-picker'
import { CycleStrip, CycleStripLegend } from '@/features/cycle/cycle-strip'
import { currentLanguage } from '@/i18n'
import { DEFAULT_AMOUNT_PRESETS } from '@/lib/amount-presets'
import { type Cycle, cycleContaining, dailyAllowance, daysUntilNextCycle } from '@/lib/cycle'
import type { Transaction } from '@/lib/database'
import { addDays, diffInDays, type IsoDate, parseIsoDate, todayIn, zonedTimestamp } from '@/lib/dates'
import { formatCycleRange } from '@/lib/format'
import { cn } from '@/lib/utils'
import { APP_VERSION_LABEL } from '@/lib/version'
import { AlwaysShowAmounts } from '@/providers/amount-visibility'
import { useAuth } from '@/providers/auth-provider'

// Sample money for the page's live examples. Labelled as made up wherever it shows.
const SAMPLE_TOTAL = 4_780_000
const SAMPLE_RENT = 650_000
const QUICK_SPENDS = [
  { key: 'lunch', amount: 25_000 },
  { key: 'ride', amount: 19_000 },
  { key: 'coffee', amount: 18_000 },
] as const
const SAMPLE_DAILY = [35_000, 62_000, 18_000, 120_000, 45_000, 27_000, 80_000, 54_000]

const NO_DATES: ReadonlySet<IsoDate> = new Set()

const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone
const COPYRIGHT_YEAR = new Date().getFullYear()

/** Sign-up and sign-in, or the way back in for someone already signed in. */
function Actions({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { session } = useAuth()
  if (session) {
    return (
      <div className={className}>
        <Button asChild size="lg" className="h-12 px-6 text-base">
          <Link to="/dashboard">{t('landing.openDashboard')}</Link>
        </Button>
      </div>
    )
  }
  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      <Button asChild size="lg" className="h-12 px-6 text-base">
        <Link to="/register">{t('landing.register')}</Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
        <Link to="/login">{t('landing.login')}</Link>
      </Button>
    </div>
  )
}

function Header() {
  const { t } = useTranslation()
  const { session } = useAuth()
  return (
    <header className="shell">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-2 px-4 sm:h-20 sm:px-6 lg:px-10">
        <Link to="/" className="shrink-0 rounded-lg">
          <Wordmark />
        </Link>
        <nav aria-label={t('nav.mainMenu')} className="flex items-center gap-0.5 sm:gap-1">
          <a href="#fitur" className="hidden rounded-full px-3 py-2 text-sm font-semibold hover:bg-muted md:inline-block">
            {t('landing.nav.features')}
          </a>
          <LanguageSwitch />
          <ThemeToggle />
          {session ? (
            <Button asChild size="sm" className="ml-1">
              <Link to="/dashboard">{t('landing.openDashboard')}</Link>
            </Button>
          ) : (
            <>
              <Link to="/login" className="hidden rounded-full px-3 py-2 text-sm font-semibold hover:bg-muted sm:inline-block">
                {t('landing.login')}
              </Link>
              <Button asChild size="sm" className="ml-1">
                <Link to="/register">
                  <span className="sm:hidden">{t('landing.registerShort')}</span>
                  <span className="hidden sm:inline">{t('landing.register')}</span>
                </Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}

/** The promise, then the app's own strip answering it with sample money the visitor can spend and lock. */
function Hero() {
  const { t } = useTranslation()
  const language = currentLanguage()
  const [locked, setLocked] = useState(true)
  const [spends, setSpends] = useState<number[]>([])
  const today = todayIn(browserTimezone)
  // The sample payday sits 18 days back, so the strip always shows days gone and days to come.
  const payday = parseIsoDate(addDays(today, -18)).day
  const cycle = cycleContaining(today, payday)
  const daysLeft = daysUntilNextCycle(today, payday)
  const total = SAMPLE_TOTAL - spends.reduce((sum, amount) => sum + amount, 0)
  const lockedAmount = locked ? SAMPLE_RENT : 0
  const perDay = dailyAllowance(total - lockedAmount, daysLeft)
  const transactions = [
    ...sampleTransactions(cycle, today),
    ...spends.map((amount, index) => sampleExpense(`spend-${index}`, amount, today)),
  ]

  return (
    <section aria-labelledby="hero-title" className="shell">
      <div className="mx-auto max-w-[1280px] px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-10 lg:pb-14">
        <h1 id="hero-title" className="display max-w-[15ch] text-[clamp(3.25rem,9vw,8rem)] leading-[0.92]">
          {t('landing.hero.title')}
        </h1>
        <div className="mt-6 flex flex-col gap-6 lg:mt-8 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-[52ch] text-[17px] leading-relaxed lg:text-lg">{t('landing.hero.lead')}</p>
          <Actions className="shrink-0" />
        </div>

        <div className="mt-10 border-t pt-6 lg:mt-14">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[15px] font-semibold">{t('landing.hero.available')}</p>
              <p aria-live="polite">
                <Money amount={total - lockedAmount} className="figure block text-[clamp(3rem,14vw,5rem)] leading-none font-extrabold tracking-[-0.03em]" />
              </p>
              <p className="mt-2 text-[15px]">
                <Trans i18nKey="dashboard.dailyAllowance" components={{ amount: <Money amount={perDay} className="font-bold" /> }} />
                <span className="text-muted-foreground">, {t('dashboard.paydayIn', { count: daysLeft }).toLocaleLowerCase(language)}</span>
              </p>
            </div>
            <div className="flex flex-col gap-4 lg:items-end">
              <label className="flex items-center gap-3 text-[15px] font-semibold">
                <Switch checked={locked} onCheckedChange={setLocked} />
                {t('landing.hero.lockRent')}
                <Money amount={SAMPLE_RENT} tone="locked" />
              </label>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('landing.hero.tryLabel')}>
                {QUICK_SPENDS.map((spend) => (
                  <Button key={spend.key} variant="secondary" className="touch-manipulation" onClick={() => setSpends((list) => [...list, spend.amount])}>
                    {t(`landing.hero.${spend.key}`)}
                    <Money amount={spend.amount} tone="expense" signed />
                  </Button>
                ))}
                {spends.length > 0 && (
                  <Button variant="ghost" size="icon" aria-label={t('landing.hero.reset')} onClick={() => setSpends([])}>
                    <RotateCcw />
                  </Button>
                )}
              </div>
            </div>
          </div>
          <CycleStrip
            cycle={cycle}
            today={today}
            transactions={transactions}
            timezone={browserTimezone}
            dueDates={locked ? new Set([addDays(today, 5)]) : NO_DATES}
            allowance={perDay}
            linkDays={false}
            className="-mx-4 mt-7 px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 xl:mx-0 xl:px-0"
          />
          <div className="mt-4 flex flex-wrap justify-between gap-x-6 gap-y-2">
            <CycleStripLegend />
            <p className="text-[13px] text-muted-foreground">{t('landing.hero.sampleNote')}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function sampleExpense(id: string, amount: number, date: IsoDate): Transaction {
  return {
    id,
    user_id: '',
    type: 'expense',
    amount,
    occurred_at: zonedTimestamp(date, '12:00', browserTimezone),
    account_id: '',
    to_account_id: null,
    category_id: null,
    note: null,
    parent_transaction_id: null,
    created_at: '',
    updated_at: '',
  }
}

/** A Cycle of made-up spending: one expense a day before today, so the strip has something to draw. */
function sampleTransactions(cycle: Cycle, today: IsoDate): Transaction[] {
  return Array.from({ length: diffInDays(today, cycle.start) }, (_, index) => {
    const date = addDays(cycle.start, index)
    return sampleExpense(date, SAMPLE_DAILY[(index * 5) % SAMPLE_DAILY.length], date)
  })
}

function SectionHeading({ id, title, body }: { id: string; title: string; body: string }) {
  return (
    <div className="max-w-[560px]">
      <h2 id={id} className="display text-[clamp(2.75rem,5.4vw,4.75rem)] leading-[0.95]">
        {title}
      </h2>
      <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-muted-foreground">{body}</p>
    </div>
  )
}

function CycleSection() {
  const { t } = useTranslation()
  const [payday, setPayday] = useState(25)
  const today = todayIn(browserTimezone)
  const range = formatCycleRange(cycleContaining(today, payday), currentLanguage())

  return (
    <section id="fitur" aria-labelledby="cycle-title" className="scroll-mt-4">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-x-20 gap-y-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-10 lg:py-32">
        <SectionHeading id="cycle-title" title={t('landing.cycle.title')} body={t('landing.cycle.body')} />
        <div>
          <p className="mb-3 text-[15px] font-semibold">{t('landing.cycle.payday')}</p>
          <CycleDayPicker value={payday} onChange={setPayday} />
          <p aria-live="polite" className="mt-6">
            <span className="figure block text-[clamp(1.75rem,3.4vw,2.75rem)] leading-tight">{range}</span>
            <span className="mt-1 block text-[15px] text-muted-foreground">{t('dashboard.paydayIn', { count: daysUntilNextCycle(today, payday) })}</span>
          </p>
        </div>
      </div>
    </section>
  )
}

const LOG_CATEGORIES = [
  { key: 'food', icon: 'utensils', color: 'orange' },
  { key: 'transport', icon: 'bus', color: 'sky' },
  { key: 'groceries', icon: 'shopping-basket', color: 'teal' },
] as const
type LogCategory = (typeof LOG_CATEGORIES)[number]

function LogSection() {
  const { t } = useTranslation()
  const [amount, setAmount] = useState<number | null>(null)
  const [category, setCategory] = useState<LogCategory | null>(null)
  const [saved, setSaved] = useState<Array<{ id: number; amount: number; category: LogCategory }>>([])

  const save = () => {
    if (!amount || !category) return
    setSaved((list) => [{ id: Date.now(), amount, category }, ...list].slice(0, 3))
    setAmount(null)
    setCategory(null)
  }

  return (
    <section aria-labelledby="log-title" className="bg-raised">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-x-20 gap-y-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-10 lg:py-32">
        <SectionHeading id="log-title" title={t('landing.log.title')} body={t('landing.log.body')} />
        <div className="w-full">
          <p className="text-sm font-semibold text-muted-foreground">{t('landing.log.amount')}</p>
          <Money amount={amount ?? 0} tone={amount ? 'expense' : 'muted'} className="figure mt-1 block text-[4rem] leading-none" />
          <AmountPresets presets={DEFAULT_AMOUNT_PRESETS} amount={amount} onChange={setAmount} wrap className="mt-3" />
          <p className="mt-5 text-sm font-semibold text-muted-foreground">{t('landing.log.category')}</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {LOG_CATEGORIES.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={category?.key === item.key}
                onClick={() => setCategory(item)}
                className="flex touch-manipulation flex-col items-center gap-1.5 rounded-xl border bg-card px-2 py-3 text-sm font-semibold transition-colors outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-brand-soft"
              >
                <CategoryTile icon={item.icon} color={item.color} className="size-9" />
                {t(`landing.log.${item.key}`)}
              </button>
            ))}
          </div>
          <Button className="mt-5 h-11 w-full text-base" disabled={!amount || !category} onClick={save}>
            {t('landing.log.save')}
          </Button>
          <div className="mt-5 border-t pt-4">
            <p className="text-sm font-semibold">{t('landing.log.saved')}</p>
            {saved.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">{t('landing.log.empty')}</p>
            ) : (
              <ul className="mt-1">
                {saved.map((row) => (
                  <li key={row.id} className="flex items-center gap-3 py-2">
                    <CategoryTile icon={row.category.icon} color={row.category.color} className="size-8" />
                    <span className="flex-1 text-sm font-semibold">{t(`landing.log.${row.category.key}`)}</span>
                    <Money amount={row.amount} tone="expense" signed className="figure text-lg" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

const FEATURES = ['safePay', 'budget', 'recurring', 'calendar', 'reports', 'bulk', 'accounts', 'app'] as const

function FeatureList() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="features-title" className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-10 lg:py-32">
      <h2 id="features-title" className="display text-[clamp(2.75rem,5.4vw,4.75rem)]">
        {t('landing.features.title')}
      </h2>
      <dl className="mt-10 border-b">
        {FEATURES.map((key) => (
          <div key={key} className="grid gap-x-20 gap-y-1 border-t py-5 lg:grid-cols-2 lg:items-baseline">
            <dt className="section-title lg:text-[1.75rem] lg:leading-9">{t(`landing.features.${key}.name`)}</dt>
            <dd className="max-w-[56ch] text-base text-muted-foreground">{t(`landing.features.${key}.body`)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** The page ends where the strip does: at payday's solid violet wall. */
function Closing() {
  const { t } = useTranslation()
  const { session } = useAuth()
  const onDock = 'h-12 bg-[#d9c7fa] px-6 text-base text-[#21112f] hover:bg-white'
  return (
    <section aria-labelledby="cta-title" className="bg-dock text-dock-foreground">
      <div className="mx-auto flex max-w-[1280px] flex-col items-start gap-10 px-4 py-20 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-10 lg:py-28">
        <div>
          <h2 id="cta-title" className="display text-[clamp(3.25rem,8vw,7rem)] leading-[0.92]">
            {t('landing.cta.title')}
          </h2>
          <p className="mt-5 max-w-[52ch] text-[17px] text-dock-muted">{t('landing.cta.body')}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          {session ? (
            <Button asChild size="lg" className={onDock}>
              <Link to="/dashboard">{t('landing.openDashboard')}</Link>
            </Button>
          ) : (
            <>
              <Button asChild size="lg" className={onDock}>
                <Link to="/register">{t('landing.register')}</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 border-white/40 px-6 text-base text-dock-foreground hover:bg-white/10 hover:text-dock-foreground"
              >
                <Link to="/login">{t('landing.login')}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
      <p>{t('landing.footer.legal', { year: COPYRIGHT_YEAR, version: APP_VERSION_LABEL })}</p>
      <div className="-ml-2 flex items-center sm:ml-0" role="group" aria-label={t('landing.footer.display')}>
        <LanguageSwitch />
        <ThemeToggle />
      </div>
    </footer>
  )
}

export function LandingPage() {
  return (
    <AlwaysShowAmounts>
      <Header />
      <main className="overflow-x-clip">
        <Hero />
        <CycleSection />
        <LogSection />
        <FeatureList />
        <Closing />
      </main>
      <Footer />
    </AlwaysShowAmounts>
  )
}
