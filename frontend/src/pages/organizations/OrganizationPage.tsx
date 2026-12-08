import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { ConfirmDelete } from '../../components/dialogs/ConfirmDelete'
import { DealList } from '../../components/DealList'
import { Band } from '../../components/layout/Band'
import { Panel } from '../../components/layout/Panel'
import { Muted, WebsiteLink } from '../../components/Muted'
import { BandDelete, BandEdit, Details, Loading, useRecordId } from '../../components/RecordParts'
import { StatusTag } from '../../components/Tag'
import { isNotFound } from '../../lib/api'
import { useOrganization } from '../../lib/queries'
import { ContactForm } from '../contacts/ContactForm'
import { DealForm } from '../deals/DealForm'
import { NotFound } from '../NotFound'
import { OrganizationForm } from './OrganizationForm'

/** R-PAGE-1: details, contacts and deals, with Add contact and Add deal. */
export function OrganizationPage() {
  const id = useRecordId()
  const query = useOrganization(id ?? 0)
  const navigate = useNavigate()
  if (id === null || isNotFound(query.error)) return <NotFound kind="organization" />
  if (!query.data)
    return query.isError ? <p className="panel">Couldn't load the organization.</p> : <Loading what="organization" />
  const org = query.data
  const picked = { id: org.id, name: org.name }

  return (
    <>
      <Band
        title={
          <>
            <p className="text-sm text-mist">Organization</p>
            <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{org.name}</h1>
            {org.industry && <p className="mt-1.5 text-mist">{org.industry}</p>}
          </>
        }
        actions={
          <>
            <OrganizationForm id={org.id} trigger={<BandEdit />} />
            <ConfirmDelete
              kind="organization"
              id={org.id}
              name={org.name}
              trigger={<BandDelete />}
              onDeleted={() => navigate('/organizations')}
            />
          </>
        }
      />
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel title="Details" titleId="details-title">
          <Details
            items={[
              ['Website', org.website ? <WebsiteLink website={org.website} /> : <Muted>None</Muted>],
              ['Industry', org.industry ?? <Muted>None</Muted>],
              ['Notes', org.notes ? <span className="whitespace-pre-line">{org.notes}</span> : <Muted>None</Muted>],
            ]}
          />
        </Panel>
        <div className="grid content-start gap-5">
          <Panel
            title={`Contacts (${org.contacts.length})`}
            titleId="contacts-title"
            aside={
              <ContactForm
                organization={picked}
                trigger={
                  <button type="button" className="btn btn-quiet btn-sm">
                    <Plus size={14} aria-hidden="true" />
                    Add contact
                  </button>
                }
              />
            }
          >
            {org.contacts.length === 0 ? (
              <p className="text-sm text-ink-muted">No contacts yet.</p>
            ) : (
              <ul className="grid gap-1">
                {org.contacts.map((c) => (
                  <li
                    key={c.id}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-page"
                  >
                    <div className="min-w-0">
                      <Link to={`/contacts/${c.id}`} className="font-semibold no-underline hover:underline">
                        {c.name}
                      </Link>
                      <p className="text-[13px] text-ink-muted">
                        {[c.job_title, c.email].filter(Boolean).join(' · ') || 'No details'}
                      </p>
                    </div>
                    <StatusTag status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel
            title={`Deals (${org.deals.length})`}
            titleId="deals-title"
            aside={
              <DealForm
                organization={picked}
                trigger={
                  <button type="button" className="btn btn-quiet btn-sm">
                    <Plus size={14} aria-hidden="true" />
                    Add deal
                  </button>
                }
              />
            }
          >
            <DealList deals={org.deals} show="contact" />
          </Panel>
        </div>
      </div>
    </>
  )
}
