import type { ReactNode } from 'react'
import { ALERT, STAGE_STYLE, STATUS_NAMES, STATUS_STYLE } from '../lib/stageStyle'
import type { Swatch } from '../lib/stageStyle'
import type { StageKey, Status } from '../lib/types'

type Props = { swatch: Swatch; children: ReactNode; small?: boolean }

/** A light tint with Midnight text and a small dot of the full color. */
export function Badge({ swatch, children, small = false }: Props) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap text-ink ${
        small ? 'px-[7px] text-[11.5px] leading-[18px]' : 'px-2 py-0.5 text-small leading-[18px]'
      }`}
      style={{ background: swatch.tint }}
    >
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: swatch.fill }} />
      {children}
    </span>
  )
}

export function StageBadge({ stage, name }: { stage: StageKey; name: string }) {
  return <Badge swatch={STAGE_STYLE[stage]}>{name}</Badge>
}

export function StatusBadge({ status }: { status: Status }) {
  return <Badge swatch={STATUS_STYLE[status]}>{STATUS_NAMES[status]}</Badge>
}

export function LateBadge({ small = false }: { small?: boolean }) {
  return (
    <Badge swatch={ALERT} small={small}>
      Late
    </Badge>
  )
}

export function OverdueBadge() {
  return <Badge swatch={ALERT}>Overdue</Badge>
}

export function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" className="inline-block size-2 shrink-0 rounded-full" style={{ background: color }} />
}
