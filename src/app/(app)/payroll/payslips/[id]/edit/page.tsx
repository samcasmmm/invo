import type { Metadata } from "next";
import { Suspense } from "react";
import { PayslipEditor, PayslipEditorSkeleton } from "@/features/payroll/payslip-editor";

export const metadata: Metadata = { title: "Edit payslip" };

export default function EditPayslipPage({ params }: PageProps<"/payroll/payslips/[id]/edit">) {
  return (
    <Suspense fallback={<PayslipEditorSkeleton />}>
      <PayslipEditor params={params} />
    </Suspense>
  );
}
