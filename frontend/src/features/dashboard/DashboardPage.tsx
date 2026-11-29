import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { LoadError, Loading } from '../../components/States'
import { formatLongDate } from '../../lib/format'
import { useDashboard, useStageNames } from '../../lib/queries'
import { DealForm } from '../deals/DealForm'
import { FollowUpsPanel } from './FollowUpsPanel'
import { FunnelChart } from './FunnelChart'
import { Hero } from './Hero'
import { OpenPipelinePanel } from './OpenPipelinePanel'
import { RecentActivity } from './RecentActivity'
import { WonLostChart } from './WonLostChart'

export function DashboardPage() {
  const { data, isError, refetch } = useDashboard()
  const names = useStageNames()
  const [adding, setAdding] = useState(false)

  return (
    <>
      <PageHeader
        title="Dashboard"
        accent
        aside={data ? formatLongDate(data.today) : undefined}
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" className="size-4" />
            New deal
          </Button>
        }
      />
      {isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <Hero data={data} />
          <div className="mt-4 grid grid-cols-2 gap-4 min-[1400px]:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]">
            <OpenPipelinePanel
              stages={data.pipeline}
              names={names}
              openValue={data.open_value}
              openCount={data.open_count}
              expected={data.expected}
            />
            <FunnelChart steps={data.funnel} names={names} />
            <WonLostChart months={data.months} className="col-span-2 min-[1400px]:col-span-1" />
          </div>
          <div className="mt-4 grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-4">
            <FollowUpsPanel
              key={data.follow_ups.overdue.length + data.follow_ups.coming_up.length}
              overdue={data.follow_ups.overdue}
              comingUp={data.follow_ups.coming_up}
            />
            <RecentActivity items={data.recent} names={names} />
          </div>
        </>
      )}
      <DealForm open={adding} onOpenChange={setAdding} />
    </>
  )
}
