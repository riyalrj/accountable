import { ArrowRight, FileText, Mail, Phone, UserCheck } from 'lucide-react'
import { stage as stageInfo } from '../../lib/stages'
import type { StageKey, TimelineEntry } from '../../lib/types'

const ACTIVITY_ICONS = { note: FileText, call: Phone, email: Mail }

export const TYPE_NAMES = { note: 'Note', call: 'Call', email: 'Email' } as const

/** An entry's icon in a tinted square. A stage change is tinted with its new
 * stage's color, "became a customer" with Sea Green (spec 3.7). */
export function EntryIcon({ entry }: { entry: Pick<TimelineEntry, 'kind' | 'type' | 'to'> }) {
  let Icon = FileText
  let tint = 'var(--color-mist)'
  if (entry.kind === 'activity' && entry.type) Icon = ACTIVITY_ICONS[entry.type]
  if (entry.kind === 'stage_change') {
    Icon = ArrowRight
    tint = stageInfo(entry.to as StageKey)?.color ?? tint
  }
  if (entry.kind === 'status_change') {
    Icon = UserCheck
    tint = 'var(--color-sea-green)'
  }
  return (
    <span
      aria-hidden="true"
      className="grid size-[34px] flex-none place-items-center rounded-[10px] text-ink"
      style={{ background: `color-mix(in srgb, ${tint} var(--tint-icon), var(--color-panel))` }}
    >
      <Icon size={16} strokeWidth={2} />
    </span>
  )
}
