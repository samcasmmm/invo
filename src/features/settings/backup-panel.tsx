"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { DownloadIcon, ShieldCheckIcon, ShieldAlertIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { backupFileName, exportBackup, parseBackupFile, restoreBackup, type Backup } from "@/lib/db/backup";
import { errorMessage } from "@/lib/core/errors";
import { Card } from "./settings-form";

type Pending = { backup: Backup; counts: { businesses: number; clients: number; documents: number }; fileName: string };

let persisted: boolean | null = null;
const listeners = new Set<() => void>();
function subscribePersisted(cb: () => void) {
  listeners.add(cb);
  if (persisted === null && navigator.storage?.persisted) {
    navigator.storage.persisted().then((p) => {
      persisted = p;
      listeners.forEach((l) => l());
    });
  }
  return () => listeners.delete(cb);
}

export function BackupPanel() {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const isPersisted = useSyncExternalStore(subscribePersisted, () => persisted, () => null);

  async function download() {
    try {
      const blob = await exportBackup();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = backupFileName();
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Backup downloaded");
    } catch (err) {
      toast.error("Couldn't export your data", { description: errorMessage(err) });
    }
  }

  async function choose(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file) return;
    const result = await parseBackupFile(file);
    if (!result.ok) {
      toast.error("Can't import that file", { description: result.error });
      return;
    }
    setPending({ backup: result.backup, counts: result.counts, fileName: file.name });
  }

  async function restore() {
    if (!pending) return;
    try {
      await restoreBackup(pending.backup);
      toast.success(`Restored ${pending.counts.businesses} businesses, ${pending.counts.documents} documents, and ${pending.counts.clients} contacts`);
    } catch (err) {
      toast.error("Import failed. Nothing was changed.", { description: errorMessage(err) });
    } finally {
      setPending(null);
    }
  }

  return (
    <Card
      title="Backup"
      description="Covers every business. Everything is stored in this browser only. Clearing site data or switching browsers loses it, so download a backup now and then."
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-3">
          <Button onClick={download}>
            <DownloadIcon /> Download backup
          </Button>
          <Button variant="outline" onClick={() => input.current?.click()}>
            <UploadIcon /> Restore from backup
          </Button>
          <input
            ref={input}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => choose(e.target.files?.[0])}
          />
        </div>
        {isPersisted === null ? null : isPersisted ? (
          <p className="flex items-center gap-2 text-sm text-ink-paid">
            <ShieldCheckIcon className="size-4" /> This browser won&apos;t clear your data to free up space.
          </p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldAlertIcon className="size-4" /> This browser may clear your data when storage runs low. Keep a backup.
          </p>
        )}
      </div>

      <AlertDialog open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace all data with this backup?</AlertDialogTitle>
            <AlertDialogDescription>
              {pending
                ? `${pending.fileName} has ${pending.counts.businesses} businesses, ${pending.counts.documents} documents, and ${pending.counts.clients} contacts. Everything currently in Invo, for every business, will be replaced. Download a backup first if you might need it.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={restore}>
              Replace my data
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
