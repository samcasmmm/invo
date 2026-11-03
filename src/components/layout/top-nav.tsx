"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/invoices", label: "Invoices" },
  { href: "/clients", label: "Clients" },
  { href: "/settings", label: "Settings" },
] as const;

function Links({ active }: { active?: string }) {
  return (
    <nav aria-label="Main" className="-mb-px flex h-14 items-stretch gap-1 overflow-x-auto">
      {ITEMS.map(({ href, label }) => {
        const isActive = active === href || Boolean(active?.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center border-b-2 px-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:text-foreground",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function TopNav() {
  return <Links active={usePathname()} />;
}

TopNav.Static = function TopNavStatic() {
  return <Links />;
};
