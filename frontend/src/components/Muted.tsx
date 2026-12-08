import { Fragment, type ReactNode } from 'react'

export function Muted({ children }: { children: ReactNode }) {
  return <span className="text-ink-muted">{children}</span>
}

/** An email or web address that may wrap after "@" or before a dot when its
 * column is narrow, as at 1024 px, and stays on one line otherwise. */
export function Breakable({ text }: { text: string }) {
  const parts = text.split(/(?<=@)|(?=\.)/)
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </>
  )
}

/** A website as typed, shown as a link. */
export function WebsiteLink({ website }: { website: string }) {
  const href = /^https?:\/\//i.test(website) ? website : `https://${website}`
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="text-cerulean-strong underline-offset-2 hover:underline"
    >
      <Breakable text={website} />
    </a>
  )
}
