import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  AwardIcon,
  BadgeCheckIcon,
  BuildingIcon,
  CalculatorIcon,
  ClipboardListIcon,
  FileSignatureIcon,
  FilesIcon,
  FileTextIcon,
  ImageIcon,
  LandmarkIcon,
  LockIcon,
  MailIcon,
  PercentIcon,
  PiggyBankIcon,
  PresentationIcon,
  QrCodeIcon,
  ReceiptIcon,
  ScissorsIcon,
  ScrollTextIcon,
  ShoppingCartIcon,
  StampIcon,
  TrendingUpIcon,
  TruckIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { TOOL_CATEGORIES, type Tool } from "@/lib/catalog/tools";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Home" };

const ICONS: Record<string, LucideIcon> = {
  "file-text": FileTextIcon,
  "scroll-text": ScrollTextIcon,
  receipt: ReceiptIcon,
  "shopping-cart": ShoppingCartIcon,
  wallet: WalletIcon,
  calculator: CalculatorIcon,
  mail: MailIcon,
  award: AwardIcon,
  percent: PercentIcon,
  landmark: LandmarkIcon,
  "trending-up": TrendingUpIcon,
  "piggy-bank": PiggyBankIcon,
  "file-signature": FileSignatureIcon,
  lock: LockIcon,
  stamp: StampIcon,
  "badge-check": BadgeCheckIcon,
  presentation: PresentationIcon,
  truck: TruckIcon,
  "clipboard-list": ClipboardListIcon,
  building: BuildingIcon,
  files: FilesIcon,
  scissors: ScissorsIcon,
  image: ImageIcon,
  "qr-code": QrCodeIcon,
};

export default function HomePage() {
  return (
    <PageBody className="space-y-10">
      <PageHeader
        title="What do you want to make?"
        description="Business documents and tools. Everything stays in this browser."
      />
      {TOOL_CATEGORIES.map((cat) => (
        <section key={cat.id} aria-labelledby={`cat-${cat.id}`} className="space-y-3">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 id={`cat-${cat.id}`} className="text-base font-semibold">
                {cat.name}
              </h2>
              <p className="text-sm text-muted-foreground">{cat.description}</p>
            </div>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cat.tools.map((tool) => (
              <li key={tool.name}>
                <ToolCard tool={tool} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </PageBody>
  );
}

function ToolCard({ tool }: { tool: Tool }) {
  const Icon = ICONS[tool.icon] ?? FileTextIcon;
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "grid size-8 place-items-center rounded-md",
            tool.href ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon className="size-4" />
        </span>
        {tool.href ? (
          <ArrowRightIcon className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
        ) : (
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">Coming soon</span>
        )}
      </div>
      <p className={cn("mt-3 font-medium", !tool.href && "text-muted-foreground")}>{tool.name}</p>
      <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{tool.description}</p>
    </>
  );
  const base = "block h-full rounded-lg border bg-card p-4 shadow-card";
  return tool.href ? (
    <Link
      href={tool.href}
      className={cn(
        base,
        "group transition-colors outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/30",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={cn(base, "bg-card/60 shadow-none")} aria-disabled="true">
      {body}
    </div>
  );
}
