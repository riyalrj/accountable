import { cn } from "cn";
import { useSyncExternalStore } from "react";
import { NavLink, Outlet, ScrollRestoration } from "react-router";
import { Toaster } from "sonner";

import { Loaded } from "@/components/states";
import { TopSearch } from "@/components/top-search";
import { UserMenu } from "@/components/user-menu";
import { todayInWords } from "@/lib/dates";
import { useStageList } from "@/lib/queries";
import { StagesContext } from "@/lib/stages";

const SECTIONS = [
  { to: "/", name: "Dashboard" },
  { to: "/organizations", name: "Organizations" },
  { to: "/contacts", name: "Contacts" },
  { to: "/deals", name: "Deals" },
  { to: "/pipeline", name: "Pipeline" },
];

/** The navigation along the top, with the current page below it. */
export function Layout() {
  const stages = useStageList();
  return (
    <div className="min-w-[1240px] px-10 pb-10">
      <header className="flex h-[81.75px] items-center gap-10">
        <p className="text-[23px] font-semibold tracking-[-0.025em]">Accountable</p>
        <nav aria-label="Sections" className="flex gap-1">
          {SECTIONS.map(({ to, name }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                cn(
                  "rounded-full px-4 py-2 font-medium transition-colors",
                  isActive ? "bg-chosen text-on-chosen" : "hover:bg-panel",
                )
              }
            >
              {name}
            </NavLink>
          ))}
        </nav>
        {/* The search takes the room that's left, up to its widest. */}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
          <TopSearch />
          <TodaysDate />
          <UserMenu />
        </div>
      </header>
      <main>
        <Loaded query={stages}>
          {(list) => (
            <StagesContext value={list}>
              <Outlet />
            </StagesContext>
          )}
        </Loaded>
      </main>
      <ScrollRestoration />
      <Toaster
        position="bottom-center"
        offset={28}
        toastOptions={{
          unstyled: true,
          classNames: {
            // The ones with ! replace Sonner's own focus style, which can't be seen in dark mode.
            toast:
              "left-1/2 w-max max-w-[640px] -translate-x-1/2 rounded-[12px] bg-message font-sans text-base text-on-message shadow-float! focus-visible:outline-2! focus-visible:outline-cerulean-ink!",
            title: "px-5 py-3.5",
          },
        }}
      />
    </div>
  );
}

function everyMinute(check: () => void) {
  const timer = setInterval(check, 60_000);
  return () => clearInterval(timer);
}

/** The team's date, checked every minute, so it's right after midnight if the app is left open. */
function TodaysDate() {
  const date = useSyncExternalStore(everyMinute, todayInWords);
  return <p className="num shrink-0 text-[14px] text-quiet">{date}</p>;
}
