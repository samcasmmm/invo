import type { Metadata } from "next";
import { Suspense } from "react";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { InvoicesSkeleton, InvoicesView } from "@/features/invoices/invoices-view";

export const metadata: Metadata = { title: "Invoices" };

export default function InvoicesPage() {
  return (
    <PageBody className="space-y-6">
      <PageHeader title="Invoices" />
      {/* Filters live in the URL; useSearchParams needs a Suspense boundary. */}
      <Suspense fallback={<InvoicesSkeleton />}>
        <InvoicesView />
      </Suspense>
    </PageBody>
  );
}
