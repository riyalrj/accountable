import { cn } from "cn";
import { RotateCwIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

type ProblemProps = {
  children: ReactNode;
  /** Adds a button to try again */
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
};

/** What went wrong, inside a dialog. */
export function Problem({ children, onRetry, retrying, className }: ProblemProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-center gap-4 rounded-control bg-alert-wash px-4 py-3 text-alert",
        className,
      )}
    >
      <p className="mr-auto">{children}</p>
      {onRetry && (
        <Button size="small" disabled={retrying} onClick={onRetry}>
          <RotateCwIcon />
          Try again
        </Button>
      )}
    </div>
  );
}
