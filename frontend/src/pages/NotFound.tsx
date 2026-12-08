import { Link } from 'react-router'
import { Band, PageTitle } from '../components/layout/Band'

const LISTS = {
  organization: { to: '/organizations', label: 'Organizations' },
  contact: { to: '/contacts', label: 'Contacts' },
  deal: { to: '/deals', label: 'Deals' },
}

/** Unknown routes, and links to records that no longer exist (R-PAGE-5). */
export function NotFound({ kind }: { kind?: keyof typeof LISTS }) {
  const list = kind ? LISTS[kind] : null
  return (
    <>
      <Band title={<PageTitle>{kind ? `This ${kind} doesn't exist` : 'Page not found'}</PageTitle>} />
      <div className="panel mt-5">
        {list ? (
          <p>
            This {kind} doesn't exist. It may have been deleted.{' '}
            <Link to={list.to} className="font-semibold text-cerulean-strong">
              Back to {list.label}
            </Link>
          </p>
        ) : (
          <p>
            There's no page at this address.{' '}
            <Link to="/" className="font-semibold text-cerulean-strong">
              Go to the dashboard
            </Link>
          </p>
        )}
      </div>
    </>
  )
}
