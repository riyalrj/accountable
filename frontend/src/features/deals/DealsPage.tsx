import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { DealsTable } from './DealsTable'

export function DealsPage() {
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHeader
        title="Deals"
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" className="size-4" />
            New deal
          </Button>
        }
      />
      <section aria-label="Deals" className="rounded-panel bg-panel px-[22px] py-5 shadow-panel">
        <DealsTable newOpen={adding} onNewOpenChange={setAdding} />
      </section>
    </>
  )
}
