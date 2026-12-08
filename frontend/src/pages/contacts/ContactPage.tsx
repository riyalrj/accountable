import { Link, useNavigate } from 'react-router'
import { ConfirmDelete } from '../../components/dialogs/ConfirmDelete'
import { DealList } from '../../components/DealList'
import { Band } from '../../components/layout/Band'
import { Panel } from '../../components/layout/Panel'
import { Muted } from '../../components/Muted'
import { BandDelete, BandEdit, Details, Loading, useRecordId } from '../../components/RecordParts'
import { StatusTag } from '../../components/Tag'
import { Timeline } from '../../components/timeline/Timeline'
import { isNotFound } from '../../lib/api'
import { useContact } from '../../lib/queries'
import { status as statusInfo } from '../../lib/stages'
import { NotFound } from '../NotFound'
import { ContactForm } from './ContactForm'

/** R-PAGE-2: details, status, organization, their deals and their timeline. */
export function ContactPage() {
  const id = useRecordId()
  const query = useContact(id ?? 0)
  const navigate = useNavigate()
  if (id === null || isNotFound(query.error)) return <NotFound kind="contact" />
  if (!query.data)
    return query.isError ? <p className="panel">Couldn't load the contact.</p> : <Loading what="contact" />
  const contact = query.data

  return (
    <>
      <Band
        title={
          <>
            <p className="text-sm text-mist">Contact</p>
            <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{contact.name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-3 text-mist">
              <StatusTag status={contact.status} />
              {contact.job_title && <span>{contact.job_title}</span>}
              <span>{contact.organization_name ?? 'No organization'}</span>
            </p>
          </>
        }
        actions={
          <>
            <ContactForm id={contact.id} trigger={<BandEdit />} />
            <ConfirmDelete
              kind="contact"
              id={contact.id}
              name={contact.name}
              trigger={<BandDelete />}
              onDeleted={() => navigate('/contacts')}
            />
          </>
        }
      />
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="grid content-start gap-5">
          <Panel title="Details" titleId="details-title">
            <Details
              items={[
                ['Status', statusInfo(contact.status).name],
                [
                  'Organization',
                  contact.organization_id ? (
                    <Link
                      to={`/organizations/${contact.organization_id}`}
                      className="font-semibold no-underline hover:underline"
                    >
                      {contact.organization_name}
                    </Link>
                  ) : (
                    <Muted>No organization</Muted>
                  ),
                ],
                ['Job title', contact.job_title ?? <Muted>None</Muted>],
                [
                  'Email',
                  contact.email ? (
                    <a
                      href={`mailto:${contact.email}`}
                      className="text-cerulean-strong underline-offset-2 hover:underline"
                    >
                      {contact.email}
                    </a>
                  ) : (
                    <Muted>None</Muted>
                  ),
                ],
                ['Phone', contact.phone ?? <Muted>None</Muted>],
              ]}
            />
          </Panel>
          <Panel title={`Deals as main contact (${contact.deals.length})`} titleId="deals-title">
            <DealList deals={contact.deals} show="organization" />
          </Panel>
        </div>
        <Timeline kind="contacts" id={contact.id} />
      </div>
    </>
  )
}
