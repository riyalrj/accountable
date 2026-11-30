import { Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { StatusBadge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Facts } from '../../components/Facts'
import { PageHeader } from '../../components/PageHeader'
import { Panel } from '../../components/Panel'
import { LoadError, Loading, NotFound } from '../../components/States'
import { useDeleteDialog } from '../../components/useDeleteDialog'
import { isNotFound } from '../../lib/api'
import { useContact } from '../../lib/queries'
import { STATUS_NAMES } from '../../lib/stageStyle'
import { Timeline } from '../activities/Timeline'
import { DealsTable } from '../deals/DealsTable'
import { ContactForm } from './ContactForm'

export function ContactPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: contact, error, isPending, refetch } = useContact(id)
  const [editing, setEditing] = useState(false)
  const remove = useDeleteDialog('contacts', () => navigate('/contacts'))
  const self = useMemo(() => (contact ? { id: contact.id, name: contact.name } : undefined), [contact])

  if (isNotFound(error) || !Number.isInteger(id)) return <NotFound backTo="/contacts" backLabel="Back to contacts" />
  if (error) return <LoadError onRetry={() => refetch()} />
  if (isPending || !contact || !self) return <Loading />

  return (
    <>
      <PageHeader
        title={contact.name}
        badge={<StatusBadge status={contact.status} />}
        aside={[contact.job_title, contact.organization?.name].filter(Boolean).join(', ') || undefined}
        actions={
          <>
            <Button onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" className="size-4" />
              Edit
            </Button>
            <Button variant="danger" onClick={() => remove.ask(contact)}>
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
                contact.organization ? (
                  <Link
                    to={`/organizations/${contact.organization.id}`}
                    className="font-medium text-cerulean-ink hover:underline"
                  >
                    {contact.organization.name}
                  </Link>
                ) : null,
              ],
              ['Job title', contact.job_title],
              [
                'Email',
                contact.email ? (
                  <a href={`mailto:${contact.email}`} className="font-medium text-cerulean-ink hover:underline">
                    {contact.email}
                  </a>
                ) : null,
              ],
              ['Phone', contact.phone],
              ['Status', STATUS_NAMES[contact.status]],
            ]}
          />
        </Panel>
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Deals" sub="Where they are the main contact">
            <DealsTable
              contact={self}
              prefix="deals_"
              // A deal's main contact works at its organization, so a contact with none can't start a deal.
              showNewButton={contact.organization !== null}
              preset={{ organization: contact.organization, contact: self }}
            />
          </Panel>
          <Timeline kind="contacts" id={contact.id} />
        </div>
      </div>
      <ContactForm open={editing} onOpenChange={setEditing} contactId={contact.id} />
      {remove.dialog}
    </>
  )
}
