"use client";

import { useState } from "react";
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ClientSheet } from "@/features/clients/client-sheet";
import type { Client } from "@/lib/db/types";
import { cn } from "@/lib/utils";

export function ClientPicker({
  id,
  clients,
  value,
  onChange,
  invalid,
}: {
  id?: string;
  clients: Client[];
  value: string;
  onChange: (clientId: string) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const selected = clients.find((c) => c.id === value);
  const options = clients.filter((c) => !c.archivedAt || c.id === value);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={invalid}
            className={cn("w-full justify-between font-normal", !selected && "text-muted-foreground")}
          >
            <span className="truncate">{selected ? selected.name : "Choose a client"}</span>
            <ChevronsUpDownIcon className="opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) min-w-64 p-0" align="start">
          <Command>
            <CommandInput placeholder="Search clients" />
            <CommandList>
              <CommandEmpty>No client with that name.</CommandEmpty>
              {options.length ? (
                <CommandGroup>
                  {options.map((c) => (
                    <CommandItem
                      key={c.id}
                      value={`${c.name} ${c.email} ${c.id}`}
                      onSelect={() => {
                        onChange(c.id);
                        setOpen(false);
                      }}
                    >
                      <CheckIcon className={cn(c.id === value ? "opacity-100" : "opacity-0")} />
                      <span className="truncate">{c.name}</span>
                      {c.email ? <span className="ml-auto truncate text-xs text-muted-foreground">{c.email}</span> : null}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
              <CommandSeparator />
              <CommandGroup>
                <CommandItem
                  value="__new_client__"
                  onSelect={() => {
                    setOpen(false);
                    setSheetOpen(true);
                  }}
                >
                  <PlusIcon /> Add a new client
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <ClientSheet open={sheetOpen} onOpenChange={setSheetOpen} onSaved={(c) => onChange(c.id)} />
    </>
  );
}
