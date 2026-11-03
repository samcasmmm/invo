"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDownIcon,
  FileTextIcon,
  PlusIcon,
  ReceiptIcon,
  ScrollTextIcon,
  ShoppingCartIcon,
  WalletIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createDraftInvoice } from "@/lib/db/invoices";
import { createPayslip } from "@/lib/db/payroll";
import { DOC_TYPE_IDS, docType, type DocType } from "@/lib/billing/doc-types";
import { errorMessage } from "@/lib/core/errors";

export const DOC_ICONS: Record<DocType, typeof FileTextIcon> = {
  invoice: FileTextIcon,
  quotation: ScrollTextIcon,
  receipt: ReceiptIcon,
  "purchase-order": ShoppingCartIcon,
};

function useCreate() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const create = (type: DocType, clientId?: string) =>
    startTransition(async () => {
      try {
        const draft = await createDraftInvoice({ type, clientId });
        router.push(`/billing/${draft.id}/edit`);
      } catch (err) {
        toast.error(`Couldn't create the ${docType(type).slug}`, { description: errorMessage(err) });
      }
    });
  const createSlip = () =>
    startTransition(async () => {
      try {
        const p = await createPayslip();
        router.push(`/payroll/payslips/${p.id}/edit`);
      } catch (err) {
        toast.error("Couldn't create the payslip", { description: errorMessage(err) });
      }
    });
  return { create, createSlip, pending };
}

/** One-click "New <type>" button. */
export function NewInvoiceButton({
  type = "invoice",
  clientId,
  children,
  variant,
  size,
}: {
  type?: DocType;
  clientId?: string;
  children?: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
}) {
  const { create, pending } = useCreate();
  return (
    <Button variant={variant} size={size} disabled={pending} onClick={() => create(type, clientId)}>
      <PlusIcon />
      {children ?? `New ${docType(type).slug}`}
    </Button>
  );
}

/** "New ▾" menu with every billing document type. */
export function NewDocumentMenu({
  clientId,
  size,
  compact,
  label = "New",
}: {
  clientId?: string;
  size?: React.ComponentProps<typeof Button>["size"];
  /** Hide the label on small screens. */
  compact?: boolean;
  label?: string;
}) {
  const { create, createSlip, pending } = useCreate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size={size} disabled={pending}>
          <PlusIcon />
          {compact ? <span className="sr-only sm:not-sr-only">{label}</span> : label}
          <ChevronDownIcon className="opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Billing</DropdownMenuLabel>
        {DOC_TYPE_IDS.map((t) => {
          const Icon = DOC_ICONS[t];
          return (
            <DropdownMenuItem key={t} onSelect={() => create(t, clientId)}>
              <Icon /> {docType(t).label}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className='text-xs font-medium text-muted-foreground'>Payroll</DropdownMenuLabel>
        <DropdownMenuItem onSelect={createSlip}>
          <WalletIcon /> Payslip
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
