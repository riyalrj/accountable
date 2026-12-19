import type { ReactNode } from "react";
import { Link } from "react-router";

import { DealsWonBars } from "@/components/charts/deals-won-bars";
import { Funnel } from "@/components/charts/funnel";
import { PipelineBlocks } from "@/components/charts/pipeline-blocks";
import { RevenueLine } from "@/components/charts/revenue-line";
import { linkStyle } from "@/components/details";
import { FollowUps } from "@/components/follow-ups";
import { PageTitle } from "@/components/page-title";
import { Panel } from "@/components/panel";
import { RecentActivity } from "@/components/recent-activity";
import { Loaded } from "@/components/states";
import { monthName } from "@/lib/dates";
import { money, plural } from "@/lib/format";
import { useDashboard } from "@/lib/queries";
import type { Dashboard } from "@/lib/types";

export function DashboardPage() {
  const dashboard = useDashboard();
  return (
    <>
      <PageTitle>Dashboard</PageTitle>
      <h1 className="sr-only">Dashboard</h1>
      <Loaded query={dashboard}>
        {({ months, funnel, follow_ups, recent, ...pipeline }) => {
          const [lastMonth, thisMonth] = months.slice(-2);
          const anyWon = months.some(({ deals }) => deals > 0);
          const anyDeals = funnel.some(({ value }) => value > 0);
          return (
            <div className="grid grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)_400px] gap-[22px]">
              <OpenPipeline {...pipeline} />
              <Panel>
                <Figure
                  title="Revenue won this month"
                  value={money(thisMonth.revenue)}
                  before={money(lastMonth.revenue)}
                  month={monthName(lastMonth.month)}
                />
                {anyWon ? (
                  <RevenueLine months={months} />
                ) : (
                  <Blank>Each month's revenue will be drawn here once a deal is won.</Blank>
                )}
              </Panel>
              <Panel>
                <Figure
                  title="Deals won this month"
                  value={String(thisMonth.deals)}
                  before={String(lastMonth.deals)}
                  month={monthName(lastMonth.month)}
                />
                {anyWon ? (
                  <DealsWonBars months={months} />
                ) : (
                  <Blank>The number won each month will be drawn here.</Blank>
                )}
              </Panel>
              <FollowUps followUps={follow_ups} className="col-start-3 row-span-2 row-start-2" />
              <Panel className="col-span-2">
                <h2 className="text-lg">Value that reached each stage</h2>
                <p className="text-quiet">Deals open now, or closed in the last 12 months</p>
                {anyDeals ? (
                  <div className="mt-[22px]">
                    <Funnel steps={funnel} />
                  </div>
                ) : (
                  <Blank>
                    This shows how much value is left at each stage once there are deals.
                  </Blank>
                )}
              </Panel>
              <div className="col-span-3">
                <RecentActivity entries={recent} />
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

type OpenPipelineProps = Pick<Dashboard, "open_pipeline" | "expected_revenue" | "stages">;

/** What leads the page: how much is in play, and how likely it is */
function OpenPipeline({ open_pipeline, expected_revenue, stages }: OpenPipelineProps) {
  const { value, count } = open_pipeline;
  return (
    <Panel className="col-span-3 px-9 pt-8 pb-9">
      <div className="mb-[30px] flex items-end gap-14">
        <div>
          <h2 className="text-[16px] font-medium">Open pipeline, {plural(count, "deal")}</h2>
          <p className="num text-[62px] leading-[1.1] font-bold tracking-[-0.06em]">
            {money(value)}
          </p>
        </div>
        <div>
          <h2 className="text-[16px] font-medium">Expected revenue</h2>
          <BigFigure>{money(expected_revenue)}</BigFigure>
        </div>
        {count > 0 ? (
          <p className="ml-auto max-w-[330px] pb-1 font-serif text-2xl leading-[1.2]">
            Wider blocks are worth more. The filled part is what we expect to win.
          </p>
        ) : (
          <p className="ml-auto max-w-[330px] pb-1 text-quiet">
            There are no open deals. Add one from{" "}
            <Link to="/deals" className={linkStyle}>
              Deals
            </Link>{" "}
            or{" "}
            <Link to="/pipeline" className={linkStyle}>
              Pipeline
            </Link>
            .
          </p>
        )}
      </div>
      <PipelineBlocks stages={stages} />
    </Panel>
  );
}

const BigFigure = ({ children }: { children: string }) => (
  <p className="num text-4xl leading-[1.2] font-semibold tracking-[-0.05em]">{children}</p>
);

type FigureProps = { title: string; value: string; before: string; month: string };

/** This month's figure, with last month's below it */
function Figure({ title, value, before, month }: FigureProps) {
  return (
    <div className="mb-3.5">
      <h2 className="text-[16px] font-medium">{title}</h2>
      <BigFigure>{value}</BigFigure>
      <p className="text-quiet">
        <span className="num">{before}</span> in {month}
      </p>
    </div>
  );
}

/** Where a chart will be */
const Blank = ({ children }: { children: ReactNode }) => (
  <p className="grid min-h-[200px] place-items-center px-6 text-center text-quiet">{children}</p>
);
