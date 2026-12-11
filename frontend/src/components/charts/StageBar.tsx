export interface StageBarPart {
  key: string
  value: number
  color: string
}

/** Open value by stage as one bar of rounded segments with 2 px gaps. It's
 * decoration: the same figures are always shown as text beside it. */
export function StageBar({
  parts,
  height = 8,
  empty = 'var(--color-track)',
}: {
  parts: StageBarPart[]
  height?: number
  empty?: string
}) {
  const shown = parts.filter((p) => p.value > 0)
  // 4 px corners, or fully round on a thin bar.
  const radius = Math.min(4, height / 2)
  if (shown.length === 0) {
    return <div aria-hidden="true" style={{ height, background: empty, borderRadius: radius }} />
  }
  return (
    <div aria-hidden="true" className="flex gap-[2px]" style={{ height }}>
      {shown.map((part) => (
        <div
          key={part.key}
          className="min-w-[6px]"
          style={{ flex: `${part.value} 1 0`, background: part.color, borderRadius: radius }}
        />
      ))}
    </div>
  )
}
