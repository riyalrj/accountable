import { showDate } from "@/lib/dates";
import type { Who } from "@/lib/types";

/** Who added a record and when, then who last changed it and when, if anyone has since (P5). */
export function AddedBy({ record }: { record: Who }) {
  const changed = record.updated_at !== record.created_at;
  return (
    <div className="mt-6 grid gap-0.5 text-[14px] text-quiet">
      <p>{`Added by ${record.created_by_name}, ${showDate(record.created_at)}`}</p>
      {changed && (
        <p>{`Last changed by ${record.updated_by_name}, ${showDate(record.updated_at)}`}</p>
      )}
    </div>
  );
}
