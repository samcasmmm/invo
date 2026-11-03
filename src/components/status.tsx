import { statusLabel, type DocType } from "@/lib/billing/doc-types";
import type { DisplayStatus } from "@/lib/db/types";
import { cn } from "@/lib/utils";

/** Text color per status. Compose with bg-current/NN for fills. */
export const INK: Record<DisplayStatus, string> = {
  draft: "text-ink-draft",
  sent: "text-ink-sent",
  overdue: "text-ink-overdue",
  paid: "text-ink-paid",
  accepted: "text-ink-paid",
  declined: "text-ink-void",
  void: "text-ink-void",
};

/** Small soft-filled status pill, worded for the document type. */
export function StatusBadge({
  status,
  type = "invoice",
  className,
}: {
  status: DisplayStatus;
  type?: DocType;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-md bg-current/10 px-1.5 text-xs font-medium whitespace-nowrap",
        INK[status],
        className,
      )}
    >
      {statusLabel(type, status)}
    </span>
  );
}
