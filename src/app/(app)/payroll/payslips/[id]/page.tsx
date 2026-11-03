import type { Metadata } from "next";
import { Suspense } from "react";
import { PayslipView, PayslipViewSkeleton } from "@/features/payroll/payslip-view";

export const metadata: Metadata = { title: "Payslip" };

export default function PayslipPage({ params }: PageProps<"/payroll/payslips/[id]">) {
  return (
    <Suspense fallback={<PayslipViewSkeleton />}>
      <PayslipView params={params} />
    </Suspense>
  );
}
