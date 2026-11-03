import type { DisplayStatus } from "@/lib/db/types";
import { STATUS_LABEL } from "@/lib/invoice-status";
import { cn } from "@/lib/utils";

/** Text color per status. Compose with bg-current/NN for fills. */
export const INK: Record<DisplayStatus, string> = {
  draft: "text-ink-draft",
  sent: "text-ink-sent",
  overdue: "text-ink-overdue",
  paid: "text-ink-paid",
  void: "text-ink-void",
};

/** Small soft-filled status pill. */
export function StatusBadge({ status, className }: { status: DisplayStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-md bg-current/10 px-1.5 text-xs font-medium whitespace-nowrap",
        INK[status],
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
