import type { Metadata } from "next";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { BackupPanel } from "@/features/settings/backup-panel";
import { BusinessesPanel } from "@/features/settings/businesses-panel";
import { SampleDataPanel } from "@/features/settings/sample-data-panel";
import { SettingsForm } from "@/features/settings/settings-form";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageBody className="space-y-6">
      <PageHeader title="Settings" description="Businesses, details, defaults, numbering, backup, and sample data." />
      <BusinessesPanel />
      <SettingsForm />
      <BackupPanel />
      <SampleDataPanel />
    </PageBody>
  );
}
