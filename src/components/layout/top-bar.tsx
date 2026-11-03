import { Suspense } from "react";
import Link from "next/link";
import { NewInvoiceButton } from "@/features/invoices/new-invoice-button";
import { TopNav, TopNavStatic } from "./top-nav";

export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur supports-backdrop-filter:bg-white/80 print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link
          href="/invoices"
          className="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <span
            aria-hidden
            className="grid size-6 place-items-center rounded-md bg-primary text-[13px] font-bold text-primary-foreground"
          >
            i
          </span>
          <span className="text-[15px] font-semibold tracking-tight">Invo</span>
        </Link>
        {/* usePathname suspends on dynamic routes under cacheComponents */}
        <Suspense fallback={<TopNavStatic />}>
          <TopNav />
        </Suspense>
        <div className="ml-auto">
          <NewInvoiceButton size="sm" />
        </div>
      </div>
    </header>
  );
}
