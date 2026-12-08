import { Link, useNavigate } from 'react-router'
import { ConfirmDelete } from '../../components/dialogs/ConfirmDelete'
import { Band } from '../../components/layout/Band'
import { Panel } from '../../components/layout/Panel'
import { Muted } from '../../components/Muted'
import { BandDelete, BandEdit, Details, Loading, useRecordId } from '../../components/RecordParts'
import { LateTag, StageTag } from '../../components/Tag'
import { Timeline } from '../../components/timeline/Timeline'
import { isNotFound } from '../../lib/api'
import { formatDate, money } from '../../lib/format'
import { useDeal } from '../../lib/queries'
import { NotFound } from '../NotFound'
import { DealForm } from './DealForm'

/** R-PAGE-3: details, stage, value, probability, expected revenue, close date,
 * organization, main contact and the timeline. */
export function DealPage() {
  const id = useRecordId()
  const query = useDeal(id ?? 0)
  const navigate = useNavigate()
  if (id === null || isNotFound(query.error)) return <NotFound kind="deal" />
  if (!query.data) return query.isError ? <p className="panel">Couldn't load the deal.</p> : <Loading what="deal" />
  const deal = query.data

  return (
    <>
      <Band
        title={
          <>
            <p className="text-sm text-mist">Deal</p>
            <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{deal.name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-3 text-mist">
              <StageTag stage={deal.stage} />
              {deal.is_late && <LateTag />}
              <span className="num text-white">{money(deal.value)}</span>
              <span>{deal.organization_name ?? 'No organization'}</span>
            </p>
          </>
        }
        actions={
          <>
            <DealForm id={deal.id} trigger={<BandEdit />} />
            <ConfirmDelete
              kind="deal"
              id={deal.id}
              name={deal.name}
              trigger={<BandDelete />}
              onDeleted={() => navigate('/deals')}
            />
          </>
        }
      />
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel title="Details" titleId="details-title" className="self-start">
          <Details
            items={[
              ['Stage', <StageTag key="stage" stage={deal.stage} />],
              [
                'Value (USD)',
                <span key="value" className="num">
                  {money(deal.value)}
                </span>,
              ],
              [
                'Probability',
                <span key="probability" className="num">
                  {deal.probability}%
                </span>,
              ],
              [
                'Expected revenue',
                <span key="expected" className="num">
                  {money(deal.expected)}
                </span>,
              ],
              [
                'Close date',
                <span
                  key="close"
                  className={`inline-flex items-center gap-2 ${deal.is_late ? 'font-semibold text-raspberry-strong' : ''}`}
                >
                  {formatDate(deal.close_date)}
                  {deal.is_late && <LateTag />}
                </span>,
              ],
              [
                'Organization',
                deal.organization_id ? (
                  <Link
                    to={`/organizations/${deal.organization_id}`}
                    className="font-semibold no-underline hover:underline"
                  >
                    {deal.organization_name}
                  </Link>
                ) : (
                  <Muted>No organization</Muted>
                ),
              ],
              [
                'Main contact',
                deal.contact_id ? (
                  <Link to={`/contacts/${deal.contact_id}`} className="font-semibold no-underline hover:underline">
                    {deal.contact_name}
                  </Link>
                ) : (
                  <Muted>No main contact</Muted>
                ),
              ],
            ]}
          />
        </Panel>
        <Timeline kind="deals" id={deal.id} />
      </div>
    </>
  )
}
