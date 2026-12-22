import type { UseQueryResult } from "@tanstack/react-query";
import { RotateCwIcon, SearchIcon } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { useNavigate } from "react-router";

import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
  useCommandState,
} from "@/components/ui/command";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { type Answer, type FoundRecord, KINDS, useSearch } from "@/lib/search";
import type { Kind } from "@/lib/types";

const HEADINGS: Record<Kind, string> = {
  organizations: "Organizations",
  contacts: "Contacts",
  deals: "Deals",
};

const itemValue = (kind: Kind, id: number) => `${kind}/${id}`;

/** What's picked out before the arrow keys move it: the first result */
function firstValue(answer: Answer | undefined) {
  const kind = KINDS.find((each) => answer?.[each].found.length);
  return answer && kind ? itemValue(kind, answer[kind].found[0].id) : "";
}

/** What screen readers are told when the results change (F6) */
function counted(answer: Answer) {
  const shown = KINDS.reduce((sum, kind) => sum + answer[kind].found.length, 0);
  const total = KINDS.reduce((sum, kind) => sum + answer[kind].total, 0);
  if (total === 0) return `Nothing is called "${answer.for}".`;
  const results = total === 1 ? "1 result" : `${total} results`;
  return shown < total ? `${results}, ${shown} shown` : results;
}

const isInBox = (target: EventTarget | null) =>
  target instanceof Element && target.closest("[data-top-search]") !== null;

/** The search box in the top bar, which finds a record by its name and opens it (F1 to F6). */
export function TopSearch() {
  const navigate = useNavigate();
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  // cmdk names the list itself, and the box needs that name to point to it.
  const [listId, setListId] = useState<string>();
  const { search, answer } = useSearch(typed);
  // Until the answer for what's typed arrives, the last one stays on show, but nothing in it can be
  // picked, so Enter can't open a result for what was typed before.
  const waiting = answer !== undefined && answer.for !== typed.trim();
  // The first result is picked out again whenever a new answer arrives.
  const [choice, setChoice] = useState<{ answer?: Answer; value: string }>({ value: "" });
  const chosen = choice.answer === answer ? choice.value : firstValue(answer);
  const picked = waiting ? "" : chosen;
  const showing = open && typed.trim() !== "";

  const type = (text: string) => {
    setTyped(text);
    setOpen(text.trim() !== "");
  };
  const openPage = (address: string) => {
    setTyped("");
    setOpen(false);
    void navigate(`/${address}`);
  };
  const keys = (event: KeyboardEvent) => {
    // These move the cursor in the text, so the list mustn't take them.
    if (event.key === "Home" || event.key === "End") event.stopPropagation();
    if (event.key === "ArrowDown") setOpen(true);
  };

  return (
    <Command
      shouldFilter={false}
      vimBindings={false}
      value={picked}
      onValueChange={(value) => setChoice({ answer, value })}
      className="max-w-[280px] min-w-0 flex-1"
    >
      <Popover open={showing} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-3 left-3.5 size-4 text-quiet" />
            <Box
              listId={showing ? listId : undefined}
              value={typed}
              onChange={type}
              onKeyDown={keys}
              onClick={() => setOpen(true)}
            />
          </div>
        </PopoverAnchor>
        <PopoverContent
          inPlace
          align="end"
          // It's the list inside that screen readers need to know about.
          role={undefined}
          className="w-[380px]"
          // The focus stays in the box, where the typing is.
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (isInBox(event.target)) event.preventDefault();
          }}
        >
          <Results
            search={search}
            answer={answer}
            waiting={waiting}
            onOpen={openPage}
            onList={setListId}
          />
        </PopoverContent>
      </Popover>
      {showing && answer && !waiting && !search.isError && (
        <p role="status" className="sr-only">
          {counted(answer)}
        </p>
      )}
    </Command>
  );
}

type BoxProps = {
  /** The list's id, while it's open */
  listId?: string;
  value: string;
  onChange: (text: string) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onClick: () => void;
};

/**
 * The result that's picked out, for screen readers. cmdk only notes it when it picks one itself, and
 * here the first is picked by `TopSearch`, so this finds it by its value.
 */
function usePickedId(listId: string | undefined) {
  return useCommandState((state) => {
    if (listId === undefined || !state.value) return undefined;
    const value = CSS.escape(state.value);
    return document.getElementById(listId)?.querySelector(`[cmdk-item][data-value="${value}"]`)?.id;
  });
}

/**
 * The box itself. cmdk's own would say the list is open even when it isn't, so this one says so
 * itself. The arrow keys and Enter reach cmdk, which moves through the results and opens one.
 */
function Box({ listId, value, onChange, onKeyDown, onClick }: BoxProps) {
  const active = usePickedId(listId);
  return (
    <input
      data-top-search=""
      type="text"
      role="combobox"
      aria-label="Search organizations, contacts and deals"
      aria-autocomplete="list"
      aria-expanded={listId !== undefined}
      aria-controls={listId}
      aria-activedescendant={active}
      autoComplete="off"
      spellCheck={false}
      placeholder="Search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={onKeyDown}
      onClick={onClick}
      className="h-10 w-full min-w-0 rounded-full bg-panel pr-3.5 pl-10 text-ink placeholder:text-quiet"
    />
  );
}

type ResultsProps = {
  search: UseQueryResult<Answer>;
  /** The last answer, which may be for what was typed before */
  answer?: Answer;
  /** Whether the answer for what's typed is still on its way */
  waiting: boolean;
  onOpen: (address: string) => void;
  onList: (id: string | undefined) => void;
};

/** The list under the box: the results, or why there aren't any (F3 and F5) */
function Results({ search, answer, waiting, onOpen, onList }: ResultsProps) {
  const list = (node: HTMLDivElement | null) => onList(node?.id);
  if (search.isError && !search.isFetching) {
    return (
      <>
        <div role="alert" className="px-3 pt-2 pb-1">
          <p className="font-semibold">The search couldn't be done</p>
          <p className="text-sm text-quiet">{search.error.message}</p>
        </div>
        <CommandList ref={list} label="Search results" className="mt-1">
          <CommandItem
            value="try-again"
            onSelect={() => void search.refetch()}
            className="justify-start font-semibold"
          >
            <RotateCwIcon className="size-4" />
            Try again
          </CommandItem>
        </CommandList>
      </>
    );
  }
  if (!answer) return <p className="px-3 py-2 text-quiet">Searching</p>;
  const nothing = KINDS.every((kind) => answer[kind].total === 0);
  if (nothing) return <p className="px-3 py-2">Nothing is called "{answer.for}".</p>;
  return (
    <CommandList ref={list} label="Search results" className="mt-0 max-h-[min(70vh,560px)]">
      {KINDS.map((kind) => {
        const { found, total } = answer[kind];
        if (found.length === 0) return null;
        const heading =
          total > found.length ? `${HEADINGS[kind]}, ${found.length} of ${total}` : HEADINGS[kind];
        return (
          <CommandGroup key={kind} heading={heading}>
            {found.map((record) => (
              <CommandItem
                key={record.id}
                value={itemValue(kind, record.id)}
                // cmdk skips these for the arrow keys, Enter, the pointer and a click.
                disabled={waiting}
                onSelect={() => onOpen(itemValue(kind, record.id))}
                className="block"
              >
                <span className="block truncate font-medium">{record.name}</span>
                <Detail record={record} />
              </CommandItem>
            ))}
          </CommandGroup>
        );
      })}
    </CommandList>
  );
}

/** What tells a record apart from others with a name like it (F4) */
function Detail({ record }: { record: FoundRecord }) {
  const { industry, job_title, organization_name, stage } = record;
  const words = [industry, job_title, organization_name].filter(Boolean).join(", ");
  if (!words && !stage) return null;
  return (
    <span className="flex items-center gap-2 text-sm text-quiet">
      {words && <span className="truncate">{words}</span>}
      {stage && (
        <span data-stage={stage} className="inline-flex shrink-0 items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-(--c)" />
          {stage}
        </span>
      )}
    </span>
  );
}
