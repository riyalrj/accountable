import { SearchIcon } from "lucide-react";

import { Input } from "@/components/ui/input";

type SearchBoxProps = { label: string; value: string; onChange: (value: string) => void };

export function SearchBox({ label, value, onChange }: SearchBoxProps) {
  return (
    <div className="relative ml-auto w-[280px] shrink-0">
      <SearchIcon className="pointer-events-none absolute top-3 left-3 size-4 text-quiet" />
      <Input
        type="search"
        aria-label={label}
        placeholder="Search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="bg-white pl-9 hover:bg-white"
      />
    </div>
  );
}
