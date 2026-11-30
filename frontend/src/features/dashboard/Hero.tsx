// The Midnight hero: this month's revenue, three smaller figures, and revenue by month.

import { formatMonth, money, plural } from '../../lib/format'
import type { Dashboard } from '../../lib/types'
import { RevenueChart } from './RevenueChart'

function changeLine(data: Dashboard) {
  const thisMonth = data.months[data.months.length - 1]?.month
  const lastMonthName = data.months.length > 1 ? formatMonth(data.months[data.months.length - 2].month, 'MMMM') : ''
  const won = `from ${plural(data.won_this_month, 'deal')} won`
  if (data.change_pct === null) {
    return (
      <>
        <b className="font-semibold text-white">No revenue last month</b>, {won}
      </>
    )
  }
  const up = data.change_pct >= 0
  return (
    <>
      <b className={`font-semibold ${up ? 'text-sea' : 'text-white'}`}>
        {up ? '+' : '-'}
        {Math.abs(data.change_pct)}% on {lastMonthName}
      </b>
      {thisMonth ? `, ${won}` : ''}
    </>
  )
}

export function Hero({ data }: { data: Dashboard }) {
  const monthName = data.months.length ? formatMonth(data.months[data.months.length - 1].month, 'MMMM') : ''
  const minis: [string, string, string][] = [
    ['Open pipeline', money(data.open_value), plural(data.open_count, 'open deal')],
    ['Expected revenue', money(data.expected), 'From open deals'],
    [
      'Win rate',
      data.win_rate === null ? 'None yet' : `${data.win_rate}%`,
      data.win_rate === null ? 'No closed deals yet' : `${data.won_12m} of ${data.won_12m + data.lost_12m} closed`,
    ],
  ]
  return (
    <section
      aria-label="Sales this month"
      className="grid grid-cols-[minmax(300px,360px)_minmax(0,1fr)] gap-10 rounded-hero bg-ink px-8 pt-7 pb-[22px] text-mist"
    >
      <div>
        <h2 className="text-body font-medium">Revenue won in {monthName}</h2>
        <p className="num mt-1.5 text-hero font-semibold tracking-[-0.04em] text-white">
          {money(data.revenue_this_month)}
        </p>
        <p className="mt-1.5">{changeLine(data)}</p>
        <dl className="mt-[34px] grid grid-cols-3 gap-[18px]">
          {minis.map(([label, value, note]) => (
            <div key={label}>
              <dt className="text-[12.5px]">{label}</dt>
              <dd className="num mt-1 text-[19px] leading-[26px] font-semibold tracking-[-0.02em] text-white">
                {value}
              </dd>
              <dd className="text-small text-lost">{note}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold text-white">Revenue won by month</h2>
          <span className="text-[13px] text-lost">Last 12 months</span>
        </div>
        <RevenueChart months={data.months} />
      </div>
    </section>
  )
}
