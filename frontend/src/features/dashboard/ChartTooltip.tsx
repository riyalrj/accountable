import type { ReactNode } from 'react'

/** The tooltip box every chart uses: white, Midnight text, a faint shadow. */
export function TooltipBox({ title, rows }: { title: ReactNode; rows: [string, ReactNode, string?][] }) {
  return (
    <div className="rounded-card bg-panel px-3 py-2 text-[13px] text-ink shadow-lg">
      <p className="font-semibold">{title}</p>
      {rows.map(([label, value, color]) => (
        <p key={label} className="mt-0.5 flex items-center gap-2">
          {color && <span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />}
          <span className="text-ink-muted">{label}</span>
          <span className="num ml-auto pl-3 font-medium">{value}</span>
        </p>
      ))}
    </div>
  )
}
