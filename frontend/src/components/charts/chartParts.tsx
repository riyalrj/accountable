import { useEffect, useRef, useState } from 'react'
import { monthTooltip } from '../../lib/dashboardText'
import { monthLabels, type MonthLabel } from '../../lib/format'
import type { MonthFigure } from '../../lib/types'

// Shared pieces of the two month charts (plan, phase 7). The colors are
// tokens from styles.css: Recharts passes the var() strings to the SVG, and
// the browser reads them, so the charts follow light and dark mode.
export const SEA_GREEN = 'var(--color-sea-green)'
export const INK = 'var(--color-ink)'
export const INK_MUTED = 'var(--color-ink-muted)'
export const GRID = 'var(--color-grid)'
export const CURSOR = 'var(--color-cursor)'
export const CHART_HOVER = 'var(--color-chart-hover)'
/** The hollow current month is filled with the panel color. */
export const PANEL = 'var(--color-panel)'
export const MONO = "'JetBrains Mono Variable', ui-monospace, monospace"
export const SANS = "'Instrument Sans Variable', system-ui, sans-serif"

/** Narrower than this, the axis labels every other month. */
const NARROW = 520

/** The element's width, kept up to date. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

export function axisLabels(months: MonthFigure[], width: number): Map<string, MonthLabel> {
  const labels = monthLabels(
    months.map((m) => m.month),
    width > 0 && width < NARROW,
  )
  return new Map(labels.map((l) => [l.month, l]))
}

/** A month under the axis, with the year under January and the first month,
 * and "so far" under this month. */
export function MonthTick({
  x,
  y,
  payload,
  labels,
  current,
}: {
  x?: number | string
  y?: number | string
  payload?: { value: string }
  labels: Map<string, MonthLabel>
  current: string
}) {
  const info = payload ? labels.get(payload.value) : undefined
  if (!info || !info.show) return null
  const under = payload?.value === current ? 'so far' : info.year
  return (
    <g transform={`translate(${x},${y})`}>
      <text textAnchor="middle" dy={14} fill={INK_MUTED} fontSize={12} fontFamily={SANS}>
        {info.label}
      </text>
      {under && (
        <text textAnchor="middle" dy={30} fill={INK_MUTED} fontSize={12} fontFamily={SANS}>
          {under}
        </text>
      )}
    </g>
  )
}

/** "Nov 2026: $245,000 from 4 deals" */
export function MonthTooltip({
  active,
  payload,
  current,
}: {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: unknown }>
  current: string
}) {
  const figure = payload?.[0]?.payload as MonthFigure | undefined
  if (!active || !figure) return null
  return (
    <div className="popover px-3 py-2 text-[13px] font-semibold text-ink">
      {monthTooltip(figure, figure.month === current)}
    </div>
  )
}
