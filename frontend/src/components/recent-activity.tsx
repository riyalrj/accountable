import { byWords, EntryIcon, entryText, RecordOf } from "@/components/entry";
import { Panel } from "@/components/panel";
import { showWhen } from "@/lib/dates";
import type { Entry } from "@/lib/types";

/** The latest entries from every timeline, reading down the first column and then the second. */
export function RecentActivity({ entries }: { entries: Entry[] }) {
  return (
    <Panel className="pb-3">
      <h2 className="text-lg">Recent activity</h2>
      {entries.length === 0 ? (
        <p className="mt-3 mb-3.5 text-quiet">
          The latest notes, calls, emails and changes of stage will be listed here.
        </p>
      ) : (
        <ul className="mt-5 columns-2 gap-14">
          {entries.map((entry) => (
            <li
              key={`${entry.kind}-${entry.id}`}
              className="flex break-inside-avoid items-start gap-3 pb-[17px]"
            >
              <EntryIcon entry={entry} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-medium break-words">{entryText(entry)}</p>
                {/* H7: the record's name, then who added it or made the move */}
                <div className="flex min-w-0 gap-1.5 text-[14px] leading-[21.75px] text-quiet">
                  <RecordOf entry={entry} className="min-w-0" />
                  <span className="relative top-px shrink-0">
                    <span aria-hidden>·</span>
                    <span className="sr-only">{byWords(entry)}</span> {entry.by}
                  </span>
                </div>
              </div>
              <time dateTime={entry.at} className="num pt-0.5 text-sm whitespace-nowrap text-quiet">
                {showWhen(entry.at)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
