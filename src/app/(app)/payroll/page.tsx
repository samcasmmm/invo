import type { Metadata } from "next";
import { Suspense } from "react";
import { TableSkeleton } from "@/components/data-states";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { PayrollView } from "@/features/payroll/payroll-view";

export const metadata: Metadata = { title: "Payroll" };

export default function PayrollPage() {
  return (
    <PageBody className="space-y-6">
      <PageHeader title="Payroll" description="Employees and monthly payslips for this business." />
      {/* The tab lives in the URL; useSearchParams needs a Suspense boundary. */}
      <Suspense fallback={<TableSkeleton />}>
        <PayrollView />
      </Suspense>
    </PageBody>
  );
}
