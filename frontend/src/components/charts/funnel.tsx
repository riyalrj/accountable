import { WithFigure } from "@/components/ui/tooltip";
import { money } from "@/lib/format";
import type { Dashboard } from "@/lib/types";

const HEIGHT = 168;
const MIDDLE = HEIGHT / 2;

/** The value that reached each stage, from New to Won. A step's height is its value. */
export function Funnel({ steps }: { steps: Dashboard["funnel"] }) {
  const most = Math.max(...steps.map(({ value }) => value), 1);
  // Half the height, because it's drawn out from the middle. Nothing still shows as a thin line.
  const halves = steps.map(({ value }) => Math.max((value / most) * MIDDLE, 1));

  return (
    <ol className="flex">
      {steps.map(({ stage, value }, index) => (
        <li key={stage} data-stage={stage} className="flex-1 last:w-[124px] last:flex-none">
          <p className="text-[14px] leading-[18px] font-semibold">{stage}</p>
          <p className="num mt-[3px] text-[14px] leading-[18px] font-medium tracking-[-0.04em]">
            {money(value)}
          </p>
          <div className="mt-[11px] flex items-center" style={{ height: HEIGHT }}>
            <WithFigure title={stage} value={money(value)} className="w-[124px] shrink-0">
              <span
                data-testid="step"
                className="block rounded-[6px] bg-(--c)"
                style={{ height: halves[index] * 2 }}
              />
            </WithFigure>
            {index < steps.length - 1 && <Link from={halves[index]} to={halves[index + 1]} />}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The pale shape between two steps. It's stretched to fill the space there is. */
function Link({ from, to }: { from: number; to: number }) {
  const top = `M0,${MIDDLE - from}C50,${MIDDLE - from} 50,${MIDDLE - to} 100,${MIDDLE - to}`;
  const bottom = `V${MIDDLE + to}C50,${MIDDLE + to} 50,${MIDDLE + from} 0,${MIDDLE + from}Z`;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 100 ${HEIGHT}`}
      preserveAspectRatio="none"
      className="mx-0.5 h-full w-0 flex-1 fill-(--tint)"
    >
      <path d={top + bottom} />
    </svg>
  );
}
