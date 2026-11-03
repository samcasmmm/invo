"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Home" },
  { href: "/billing", label: "Billing" },
  { href: "/payroll", label: "Payroll" },
  { href: "/contacts", label: "Contacts" },
  { href: "/settings", label: "Settings" },
] as const;

function isActive(href: string, path?: string) {
  if (!path) return false;
  if (href === "/") return path === "/";
  return path === href || path.startsWith(`${href}/`);
}

function Links({ active }: { active?: string }) {
  return (
    <nav aria-label="Main" className="flex h-full items-stretch gap-1">
      {ITEMS.map(({ href, label }) => {
        const current = isActive(href, active);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "-mb-px flex items-center border-b-2 px-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:text-foreground",
              current ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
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

export function TopNavStatic() {
  return <Links />;
}
