import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { LateBadge, StageBadge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Facts } from '../../components/Facts'
import { PageHeader } from '../../components/PageHeader'
import { Panel } from '../../components/Panel'
import { LoadError, Loading, NotFound } from '../../components/States'
import { useDeleteDialog } from '../../components/useDeleteDialog'
import { isNotFound } from '../../lib/api'
import { formatDate, money, percent } from '../../lib/format'
import { useDeal, useStageNames } from '../../lib/queries'
import { Timeline } from '../activities/Timeline'
import { DealForm } from './DealForm'

export function DealPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: deal, error, isPending, refetch } = useDeal(id)
  const stageNames = useStageNames()
  const [editing, setEditing] = useState(false)
  const remove = useDeleteDialog('deals', () => navigate('/deals'))

  if (isNotFound(error) || !Number.isInteger(id)) return <NotFound backTo="/deals" backLabel="Back to deals" />
  if (error) return <LoadError onRetry={() => refetch()} />
  if (isPending || !deal) return <Loading />

  return (
    <>
      <PageHeader
        title={deal.name}
        badge={
          <span className="flex items-center gap-2">
            <StageBadge stage={deal.stage} name={stageNames[deal.stage] ?? deal.stage} />
            {deal.late && <LateBadge />}
          </span>
        }
        actions={
          <>
            <Button onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" className="size-4" />
              Edit
            </Button>
            <Button variant="danger" onClick={() => remove.ask(deal)}>
              <Trash2 aria-hidden="true" className="size-4" />
              Delete
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-[minmax(300px,1fr)_minmax(0,2fr)] items-start gap-4">
        <Panel title="Details">
          <Facts
            items={[
              [
                'Organization',
                <Link
                  key="org"
                  to={`/organizations/${deal.organization.id}`}
                  className="font-medium text-cerulean-ink hover:underline"
                >
                  {deal.organization.name}
                </Link>,
              ],
              [
                'Main contact',
                deal.contact ? (
                  <Link to={`/contacts/${deal.contact.id}`} className="font-medium text-cerulean-ink hover:underline">
                    {deal.contact.name}
                  </Link>
                ) : null,
              ],
              ['Stage', stageNames[deal.stage] ?? deal.stage],
              ['Value', <span className="num">{money(deal.value)}</span>],
              ['Probability', <span className="num">{percent(deal.probability)}</span>],
              ['Expected revenue', <span className="num">{money(deal.expected)}</span>],
              [
                'Close date',
                <span className="inline-flex items-center gap-2">
                  {formatDate(deal.close_date)}
                  {deal.late && <LateBadge />}
                </span>,
              ],
            ]}
          />
        </Panel>
        <Timeline kind="deals" id={deal.id} />
      </div>
      <DealForm open={editing} onOpenChange={setEditing} dealId={deal.id} />
      {remove.dialog}
    </>
  )
}
