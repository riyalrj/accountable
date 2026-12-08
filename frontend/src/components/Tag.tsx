import { stage as stageInfo, status as statusInfo } from '../lib/stages'
import type { StageKey, StatusKey } from '../lib/types'

/** Tags: a 15% tint with Midnight text and a solid dot (spec 3.8). */
export function StageTag({ stage }: { stage: StageKey }) {
  const info = stageInfo(stage)
  return (
    <span className="tag" style={{ ['--c' as string]: info.color }}>
      {info.name}
    </span>
  )
}

export function StatusTag({ status }: { status: StatusKey }) {
  const info = statusInfo(status)
  return (
    <span className="tag" style={{ ['--c' as string]: info.color }}>
      {info.name}
    </span>
  )
}

export function LateTag() {
  return <span className="tag tag-late">Late</span>
}
