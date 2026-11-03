import { Suspense } from "react";
import Link from "next/link";
import { NewDocumentMenu } from "@/features/invoices/new-invoice-button";
import { BusinessSwitcher } from "./business-switcher";
import { TopNav, TopNavStatic } from "./top-nav";

function Nav() {
  return (
    // usePathname suspends on dynamic routes under cacheComponents
    <Suspense fallback={<TopNavStatic />}>
      <TopNav />
    </Suspense>
  );
}

export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur supports-backdrop-filter:bg-white/80 print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="Invo home"
          className="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <span
            aria-hidden
            className="grid size-6 place-items-center rounded-md bg-primary text-[13px] font-bold text-primary-foreground"
          >
            i
          </span>
          <span className="hidden text-[15px] font-semibold tracking-tight lg:inline">Invo</span>
        </Link>
        <span aria-hidden className="mx-1 h-5 w-px bg-border" />
        <BusinessSwitcher />
        <div className="ml-4 hidden h-full md:block">
          <Nav />
        </div>
        <div className="ml-auto">
          <NewDocumentMenu size="sm" />
        </div>
      </div>
      <div className="mx-auto h-11 w-full max-w-6xl overflow-x-auto border-t px-2 sm:px-4 md:hidden">
        <Nav />
      </div>
    </header>
  );
}
