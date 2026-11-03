import type { Metadata } from "next";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { AddClientButton, ClientsView } from "@/features/clients/clients-view";

export const metadata: Metadata = { title: "Contacts" };

export default function ClientsPage() {
  return (
    <PageBody className="space-y-6">
      <PageHeader title="Contacts" description="Clients you bill and vendors you buy from, for this business." actions={<AddClientButton />} />
      <ClientsView />
    </PageBody>
  );
}
