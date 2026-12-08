import { Route, Routes } from 'react-router'
import { Rail } from './components/layout/Rail'
import { ServerBanner } from './components/layout/ServerBanner'
import { SkipLink } from './components/layout/SkipLink'
import { NotFound } from './pages/NotFound'
import { ContactPage } from './pages/contacts/ContactPage'
import { ContactsPage } from './pages/contacts/ContactsPage'
import { DashboardPage } from './pages/dashboard/DashboardPage'
import { DealPage } from './pages/deals/DealPage'
import { DealsPage } from './pages/deals/DealsPage'
import { OrganizationPage } from './pages/organizations/OrganizationPage'
import { OrganizationsPage } from './pages/organizations/OrganizationsPage'
import { PipelinePage } from './pages/pipeline/PipelinePage'

export function App() {
  return (
    <>
      <SkipLink />
      <div className="grid min-h-screen grid-cols-[100px_minmax(0,1fr)]">
        <Rail />
        <main id="main" tabIndex={-1} className="min-w-0 px-7 pt-6 pb-10 outline-none has-[[data-page=pipeline]]:pb-6">
          <ServerBanner />
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/organizations" element={<OrganizationsPage />} />
            <Route path="/organizations/:id" element={<OrganizationPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/contacts/:id" element={<ContactPage />} />
            <Route path="/deals" element={<DealsPage />} />
            <Route path="/deals/:id" element={<DealPage />} />
            <Route path="/pipeline" element={<PipelinePage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </div>
    </>
  )
}
