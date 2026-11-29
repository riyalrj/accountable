import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { ContactsTable } from './ContactsTable'

export function ContactsPage() {
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHeader
        title="Contacts"
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" className="size-4" />
            New contact
          </Button>
        }
      />
      <section aria-label="Contacts" className="rounded-panel bg-panel px-[22px] py-5 shadow-panel">
        <ContactsTable newOpen={adding} onNewOpenChange={setAdding} />
      </section>
    </>
  )
}
