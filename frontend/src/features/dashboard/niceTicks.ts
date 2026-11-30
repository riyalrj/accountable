/** Round steps for the money axis: 0, $50K, $100K, $150K rather than $35K, $70K. */
export function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 250, 500, 750, 1000]
  const rough = max / 4
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough)!
  const top = step * Math.ceil(max / step)
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
}
