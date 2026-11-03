import type { Metadata } from "next";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { BackupPanel } from "@/features/settings/backup-panel";
import { SettingsForm } from "@/features/settings/settings-form";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageBody className="space-y-8">
      <PageHeader title="Settings" description="Your business details and invoice defaults." />
      <SettingsForm />
      <BackupPanel />
    </PageBody>
  );
}
