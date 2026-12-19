import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { controlStyle } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Option = { id: number; name: string; detail?: string | null };

// Two records can have the same name, so the id makes each one different.
const itemValue = (id: number | null, name: string, detail?: string | null) =>
  `${name} ${detail ?? ""} #${id ?? "none"}`;

type LinkPickerProps = {
  id: string;
  /** What's being chosen: "organization" */
  noun: string;
  options: Option[];
  /** The record that's linked now, so it's there even if the list couldn't be loaded */
  linked?: { id: number | null; name: string | null };
  value: number | null;
  onChange: (id: number | null) => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/** Chooses a record to link to, from a list you can search. */
export function LinkPicker({
  noun,
  options: list,
  linked,
  value,
  onChange,
  ...control
}: LinkPickerProps) {
  const [open, setOpen] = useState(false);
  const none = `No ${noun}`;
  const title = `Choose the ${noun}`;
  const { id: linkedId, name: linkedName } = linked ?? {};
  const options =
    linkedId && linkedName && !list.some(({ id }) => id === linkedId)
      ? [{ id: linkedId, name: linkedName }, ...list]
      : list;
  const chosen = options.find((option) => option.id === value);
  const choose = (id: number | null) => {
    onChange(id);
    setOpen(false);
  };
  const item = (id: number | null, name: string, detail?: string | null) => (
    <CommandItem key={id ?? "none"} value={itemValue(id, name, detail)} onSelect={() => choose(id)}>
      <span className="min-w-0 truncate">
        {name}
        {detail && <span className="ml-2 text-sm text-quiet">{detail}</span>}
      </span>
      {id === value && <CheckIcon className="size-4 shrink-0 text-green-ink" />}
    </CommandItem>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        role="combobox"
        aria-expanded={open}
        className={`${controlStyle} flex h-10 items-center justify-between gap-2 text-left`}
        {...control}
      >
        <span className={value === null ? "truncate text-quiet" : "truncate"}>
          {value === null ? none : chosen?.name}
        </span>
        <ChevronDownIcon className="size-4 shrink-0 text-quiet" />
      </PopoverTrigger>
      <PopoverContent aria-label={title} className="w-(--radix-popover-trigger-width)">
        <Command
          label={title}
          // Starts on the current choice, so opening the list and pressing Enter changes nothing
          defaultValue={chosen && itemValue(chosen.id, chosen.name, chosen.detail)}
        >
          <CommandInput placeholder="Search" />
          <CommandList>
            <CommandEmpty>Nothing matches.</CommandEmpty>
            {item(null, none)}
            {options.map((option) => item(option.id, option.name, option.detail))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
