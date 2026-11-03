import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorSkeleton, InvoiceEditor } from "@/features/invoices/invoice-editor";

export const metadata: Metadata = { title: "Edit invoice" };

export default function EditInvoicePage({ params }: PageProps<"/invoices/[id]/edit">) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <InvoiceEditor params={params} />
    </Suspense>
  );
}
