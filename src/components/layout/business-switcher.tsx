"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, ChevronsUpDownIcon, PlusIcon, SettingsIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { businessInitials, createBusiness, setActiveBusiness, useActiveBusiness, useBusinesses } from "@/lib/db/businesses";
import { errorMessage } from "@/lib/core/errors";
import { cn } from "@/lib/utils";

export function BusinessAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-[11px] font-semibold text-primary",
        className,
      )}
    >
      {businessInitials(name)}
    </span>
  );
}

export function BusinessSwitcher() {
  const businesses = useBusinesses();
  const active = useActiveBusiness();
  const router = useRouter();
  const [adding, setAdding] = useState(false);

  if (businesses === undefined || active === undefined) return <Skeleton className="h-8 w-40" />;
  const visible = businesses.filter((b) => !b.archivedAt);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="max-w-56 gap-2 px-1.5" aria-label="Switch business">
            <BusinessAvatar name={active?.name || "Business"} />
            <span className="hidden truncate font-medium sm:inline">{active?.name || "Your business"}</span>
            {active?.seed ? <span className="hidden rounded bg-amber-100 px-1 py-px text-[10px] font-semibold text-amber-800 sm:inline">Sample</span> : null}
            <ChevronsUpDownIcon className="text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Businesses</DropdownMenuLabel>
          {visible.map((b) => (
            <DropdownMenuItem
              key={b.id}
              onSelect={async () => {
                if (b.id === active?.id) return;
                await setActiveBusiness(b.id);
                toast.success(`Switched to ${b.name || "your business"}`);
              }}
            >
              <BusinessAvatar name={b.name || "Business"} />
              <span className="truncate">{b.name || "Untitled business"}</span>
              {b.seed ? <span className="ml-1.5 rounded bg-amber-100 px-1 py-px text-[10px] font-semibold text-amber-800">Sample</span> : null}
              {b.id === active?.id ? <CheckIcon className="ml-auto" /> : null}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setAdding(true)}>
            <PlusIcon /> Add a business
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => router.push("/settings")}>
            <SettingsIcon /> Business settings
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AddBusinessDialog open={adding} onOpenChange={setAdding} onCreated={() => router.push("/settings")} />
    </>
  );
}

export function AddBusinessDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await createBusiness({ name: trimmed.slice(0, 200) });
      toast.success(`Added ${trimmed}`, { description: "It's now your active business." });
      setName("");
      onOpenChange(false);
      onCreated?.();
    } catch (err) {
      toast.error("Couldn't add the business", { description: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Add a business</DialogTitle>
            <DialogDescription>
              Each business keeps its own details, contacts, numbering, and documents.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="new-business-name">Business name</FieldLabel>
            <Input
              id="new-business-name"
              autoComplete="organization"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
            <FieldDescription>You can add the address, tax ID, and defaults next.</FieldDescription>
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !name.trim()}>
              Add business
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
