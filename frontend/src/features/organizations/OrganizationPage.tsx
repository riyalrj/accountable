import { Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button } from '../../components/Button'
import { Facts } from '../../components/Facts'
import { PageHeader } from '../../components/PageHeader'
import { Panel } from '../../components/Panel'
import { LoadError, Loading, NotFound } from '../../components/States'
import { useDeleteDialog } from '../../components/useDeleteDialog'
import { isNotFound } from '../../lib/api'
import { money } from '../../lib/format'
import { useOrganization } from '../../lib/queries'
import { ContactsTable } from '../contacts/ContactsTable'
import { DealsTable } from '../deals/DealsTable'
import { OrganizationForm } from './OrganizationForm'
import { WebsiteLink } from './OrganizationsPage'

export function OrganizationPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: organization, error, isPending, refetch } = useOrganization(id)
  const [editing, setEditing] = useState(false)
  const remove = useDeleteDialog('organizations', () => navigate('/organizations'))
  const self = useMemo(
    () => (organization ? { id: organization.id, name: organization.name } : undefined),
    [organization],
  )

  if (isNotFound(error) || !Number.isInteger(id))
    return <NotFound backTo="/organizations" backLabel="Back to organizations" />
  if (error) return <LoadError onRetry={() => refetch()} />
  if (isPending || !organization || !self) return <Loading />

  return (
    <>
      <PageHeader
        title={organization.name}
        aside={organization.industry ?? undefined}
        actions={
          <>
            <Button onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" className="size-4" />
              Edit
            </Button>
            <Button variant="danger" onClick={() => remove.ask(organization)}>
              <Trash2 aria-hidden="true" className="size-4" />
              Delete
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-4">
        <Panel title="Details">
          <Facts
            items={[
              ['Website', organization.website ? <WebsiteLink website={organization.website} /> : null],
              ['Industry', organization.industry],
              ['Notes', organization.notes ? <span className="whitespace-pre-line">{organization.notes}</span> : null],
            ]}
          />
        </Panel>
        <Panel title="Sales">
          <dl className="grid grid-cols-2 gap-4">
            {[
              ['Open value', money(organization.open_value), `${organization.open_deal_count} open deals`],
              ['Value won', money(organization.won_value), `${organization.deal_count} deals in all`],
            ].map(([label, value, note]) => (
              <div key={label} className="rounded-card bg-row-alt px-4 py-3">
                <dt className="text-[13px] text-ink-muted">{label}</dt>
                <dd className="num mt-1 text-xl font-semibold">{value}</dd>
                <dd className="text-small text-ink-muted">{note}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
      <div className="mt-4 flex flex-col gap-4">
        <Panel title="Contacts">
          <ContactsTable organization={self} prefix="contacts_" showNewButton />
        </Panel>
        <Panel title="Deals">
          <DealsTable organization={self} prefix="deals_" showNewButton />
        </Panel>
      </div>
      <OrganizationForm open={editing} onOpenChange={setEditing} organizationId={organization.id} />
      {remove.dialog}
    </>
  )
}
