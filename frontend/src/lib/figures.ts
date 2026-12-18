/**
 * The board's totals. They're worked out here, from the cards on screen, so they change the moment a
 * card is dropped. The backend does the dashboard's sums the same way, in backend/figures.py, and both
 * are tested with the cases in backend/tests/figures_cases.json.
 */

export type Total = { count: number; value: number; expected: number };

export function total(deals: { value: number; probability: number }[]): Total {
  let value = 0;
  let hundredths = 0;
  for (const deal of deals) {
    value += deal.value;
    hundredths += deal.value * deal.probability;
  }
  // Rounded once at the end, with halves up, in whole numbers so nothing is lost on the way
  return { count: deals.length, value, expected: Math.floor((hundredths + 50) / 100) };
}
