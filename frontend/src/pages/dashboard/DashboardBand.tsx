import { format, parseISO } from 'date-fns'
import { Plus } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import { dealsWord, greeting, lateText, overdueText } from '../../lib/dashboardText'
import { count, money, percent } from '../../lib/format'
import type { Dashboard } from '../../lib/types'
import { DealForm } from '../deals/DealForm'

const ALERT =
  'inline-flex items-center gap-2 font-semibold text-white underline decoration-white/35 underline-offset-4 hover:decoration-white'

function Figure({
  label,
  value,
  valueClass = '',
  children,
}: {
  label: string
  value: string
  valueClass?: string
  children: ReactNode
}) {
  const testId = 'figure-' + label.split(',')[0].toLowerCase().replace(/ /g, '-')
  return (
    <div>
      <h2 className="text-sm font-medium text-mist">{label}</h2>
      <p className={`num mt-1.5 text-[34px] leading-[1.05] font-semibold ${valueClass}`} data-testid={testId}>
        {value}
      </p>
      {children}
    </div>
  )
}

/** The greeting, today's date, the alert links, New deal and the four
 * headline figures (R-DASH-1, R-TAB-7). */
export function DashboardBand({ data }: { data: Dashboard }) {
  const today = parseISO(data.today)
  const { overdue, late } = data.alerts
  const rate = data.win_rate.rate

  function goToFollowUps(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    const heading = document.getElementById('follow-ups-title')
    heading?.scrollIntoView({ block: 'start' })
    heading?.focus({ preventScroll: true })
  }

  return (
    <header className="band on-dark px-8 pt-7 pb-[30px]">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="font-serif text-[56px] leading-none font-normal tracking-[-0.01em]">
            {greeting(new Date().getHours())}
          </h1>
          <p className="mt-2 text-mist">{format(today, 'EEEE, MMM d, yyyy')}</p>
          {(overdue > 0 || late > 0) && (
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              {overdue > 0 && (
                <a href="#follow-ups-title" onClick={goToFollowUps} className={ALERT}>
                  <span className="dot" style={{ background: 'var(--color-raspberry)' }} aria-hidden="true" />
                  {overdueText(overdue)}
                </a>
              )}
              {late > 0 && (
                <Link to="/deals?late=true" className={ALERT}>
                  <span className="dot" style={{ background: 'var(--color-raspberry)' }} aria-hidden="true" />
                  {lateText(late)}
                </Link>
              )}
            </p>
          )}
        </div>
        <DealForm
          trigger={
            <button type="button" className="btn btn-primary flex-none">
              <Plus size={16} aria-hidden="true" />
              New deal
            </button>
          }
        />
      </div>
      <div className="mt-[30px] grid grid-cols-2 gap-6 xl:grid-cols-4" data-testid="headline">
        <Figure label="Open pipeline" value={money(data.open.value)}>
          <p className="mt-1.5 text-[13px] text-mist">{count(data.open.count)} open deals</p>
        </Figure>
        <Figure label="Expected revenue" value={money(data.open.expected)}>
          <p className="mt-1.5 text-[13px] text-mist">Open value weighted by probability</p>
        </Figure>
        <Figure label="Won this month" value={money(data.won_this_month.value)} valueClass="text-sea-green">
          <p className="mt-1.5 text-[13px] text-mist">
            {dealsWord(data.won_this_month.count)} so far in {format(today, 'MMMM')}
          </p>
        </Figure>
        {rate === null ? (
          <Figure label="Win rate, last 12 months" value="None">
            <p className="mt-1.5 text-[13px] text-mist">No closed deals yet</p>
          </Figure>
        ) : (
          <Figure label="Win rate, last 12 months" value={percent(rate)}>
            <div className="mt-2.5 h-1.5 rounded-full bg-mist/20" aria-hidden="true">
              <div className="h-full rounded-full bg-sea-green" style={{ width: `${Math.round(rate * 100)}%` }} />
            </div>
            <p className="mt-2 text-[13px] text-mist">
              {count(data.win_rate.won)} won, {count(data.win_rate.lost)} lost
            </p>
          </Figure>
        )}
      </div>
    </header>
  )
}
