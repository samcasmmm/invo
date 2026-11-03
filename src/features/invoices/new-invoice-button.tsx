"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createDraftInvoice } from "@/lib/db/invoices";
import { errorMessage } from "@/lib/errors";

export function NewInvoiceButton({
  clientId,
  children = "New invoice",
  variant,
  size,
}: {
  clientId?: string;
  children?: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={variant}
      size={size}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            const draft = await createDraftInvoice({ clientId });
            router.push(`/invoices/${draft.id}/edit`);
          } catch (err) {
            toast.error("Couldn't create the invoice", { description: errorMessage(err) });
          }
        })
      }
    >
      <PlusIcon /> {children}
    </Button>
  );
}
