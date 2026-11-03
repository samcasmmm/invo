import type { Metadata } from "next";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { AddClientButton, ClientsView } from "@/features/clients/clients-view";

export const metadata: Metadata = { title: "Clients" };

export default function ClientsPage() {
  return (
    <PageBody className="space-y-6">
      <PageHeader title="Clients" description="The people and companies you bill." actions={<AddClientButton />} />
      <ClientsView />
    </PageBody>
  );
}
