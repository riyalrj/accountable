import { useState } from 'react'
import { PageHeader } from '../../components/PageHeader'
import { LoadError, Loading } from '../../components/States'
import { plural } from '../../lib/format'
import { useMeta, usePipeline } from '../../lib/queries'
import type { StageKey } from '../../lib/types'
import { DealForm } from '../deals/DealForm'
import { Board } from './Board'
import { SummaryBar } from './SummaryBar'

export function PipelinePage() {
  const board = usePipeline()
  const meta = useMeta()
  const [adding, setAdding] = useState<{ stage?: StageKey } | null>(null)

  return (
    // The board fills the window down to the frame's bottom edge, as in mockup C, so it takes back the
    // main area's bottom padding. Each column scrolls on its own.
    <div className="-mb-5 flex h-[calc(100vh-44px)] min-h-[560px] flex-col">
      <PageHeader
        title="Pipeline"
        aside={board.data ? `${plural(board.data.open_count, 'open deal')}, ${board.data.late_count} late` : undefined}
      />
      {board.isError || meta.isError ? (
        <LoadError onRetry={() => (board.isError ? board.refetch() : meta.refetch())} />
      ) : !board.data || !meta.data ? (
        <Loading />
      ) : (
        <>
          <SummaryBar board={board.data} onNewDeal={() => setAdding({})} />
          <Board board={board.data} meta={meta.data} onAddDeal={(stage) => setAdding({ stage })} />
        </>
      )}
      <DealForm open={adding !== null} onOpenChange={(open) => !open && setAdding(null)} preset={adding ?? undefined} />
    </div>
  )
}
