import { DealsWonChart } from '../../components/charts/DealsWonChart'
import { Funnel } from '../../components/charts/Funnel'
import { RevenueChart } from '../../components/charts/RevenueChart'
import { Band, PageTitle } from '../../components/layout/Band'
import { Panel } from '../../components/layout/Panel'
import { dealsWord } from '../../lib/dashboardText'
import { money } from '../../lib/format'
import { useDashboard } from '../../lib/queries'
import { DashboardBand } from './DashboardBand'
import { FollowUps } from './FollowUps'
import { RecentActivity } from './RecentActivity'
import { StagePanel } from './StagePanel'

function Aside({ value, testId }: { value: string; testId: string }) {
  return (
    <>
      <span className="num block text-lg font-semibold" data-testid={testId}>
        {value}
      </span>
      <small className="block text-[13px] text-ink-muted">in the last 12 months</small>
    </>
  )
}

/** The dashboard (spec 3.6, R-DASH-1 to R-DASH-7). */
export function DashboardPage() {
  const query = useDashboard()
  const data = query.data
  if (!data) {
    return (
      <>
        <Band title={<PageTitle>Dashboard</PageTitle>} />
        <p className="panel mt-5 text-ink-muted">
          {query.isError
            ? "Couldn't load the dashboard. Check that the server is running."
            : 'Loading the dashboard...'}
        </p>
      </>
    )
  }

  return (
    <>
      <DashboardBand data={data} />
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <StagePanel data={data} />
        <Panel
          title="How far deals get"
          titleId="funnel-title"
          sub="Deals created in the last 12 months, by the furthest stage reached"
        >
          <Funnel steps={data.funnel} />
        </Panel>
        <Panel
          title="Revenue won"
          titleId="revenue-title"
          sub="Per month, by close date"
          aside={<Aside value={money(data.year.revenue)} testId="year-revenue" />}
        >
          <RevenueChart months={data.months} />
        </Panel>
        <Panel
          title="Deals won"
          titleId="won-title"
          sub="Per month, by close date"
          aside={<Aside value={dealsWord(data.year.count)} testId="year-count" />}
        >
          <DealsWonChart months={data.months} />
        </Panel>
        <FollowUps data={data} />
        <RecentActivity entries={data.recent} />
      </div>
    </>
  )
}
