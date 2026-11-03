import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientDetail, DetailSkeleton } from "@/features/clients/client-detail";

export const metadata: Metadata = { title: "Client" };

export default function ClientPage({ params }: PageProps<"/contacts/[id]">) {
  return (
    // The id is only known at request time; unwrap it inside Suspense (cacheComponents).
    <Suspense fallback={<DetailSkeleton />}>
      <ClientDetail params={params} />
    </Suspense>
  );
}
