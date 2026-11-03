import type { Metadata } from "next";
import { Suspense } from "react";
import { InvoiceView, ViewSkeleton } from "@/features/invoices/invoice-view";

export const metadata: Metadata = { title: "Invoice" };

export default function InvoicePage({ params }: PageProps<"/invoices/[id]">) {
  return (
    // The id is only known at request time; unwrap it inside Suspense (cacheComponents).
    <Suspense fallback={<ViewSkeleton />}>
      <InvoiceView params={params} />
    </Suspense>
  );
}
