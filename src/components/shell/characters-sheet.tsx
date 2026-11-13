"use client";

import { useState, type ChangeEvent, type ReactNode } from "react";
import { ArchiveIcon, ArchiveRestoreIcon, DownloadIcon, PlusIcon, Trash2Icon, UploadIcon, XIcon } from "lucide-react";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ActiveCharacter } from "@/lib/character/use-active-character";
import { downloadText } from "@/lib/download";
import { blankDocument } from "@/lib/progeny/document";
import { ProgenyError } from "@/lib/progeny/errors";
import { backupFile, buildBackup, exportDocument, restoreBackup } from "@/lib/progeny/export";
import { parseCharacterFile, readJsonFile } from "@/lib/progeny/import";
import type { Normalized } from "@/lib/progeny/normalize";
import type { ProgenyDocument } from "@/lib/progeny/types.generated";
import { createCharacter, listCharacters, removeCharacter, type CharacterSummary } from "@/lib/storage/characters";
import { cn } from "@/lib/utils";

export interface CharactersSheetProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  active: ActiveCharacter | null;
}

/** Phones get 44px targets, desktop 36px (ROADMAP tap-target rule: 44 / 32). */
const TARGET = "h-11 md:h-9";
const ACCEPT = ".json,application/json";
/** Character files are a few KB; anything this big is the wrong file. */
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const labelOf = (name: string) => name || "Unnamed character";
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "Prefix: path: reason" for problems the user can act on; other errors propagate. */
function explain(prefix: string, e: unknown): string {
  if (e instanceof ProgenyError) return `${prefix}: ${e.path ? `${e.path}: ` : ""}${e.message}`;
  if (e instanceof Error) return `${prefix}: ${e.message}`;
  throw e;
}

/** Reads the chosen file and clears the input so choosing the same file again fires again. */
async function takeFile(e: ChangeEvent<HTMLInputElement>): Promise<string | null> {
  const input = e.currentTarget;
  const file = input.files?.[0];
  input.value = "";
  if (file === undefined) return null;
  if (file.size > MAX_FILE_BYTES) throw new ProgenyError("File is too large (over 5 MB)");
  return file.text();
}

export function CharactersSheet({ open, onOpenChange, active }: CharactersSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader className="flex-row items-start justify-between gap-2">
          <div className="min-w-0">
            <SheetTitle>Characters</SheetTitle>
            <SheetDescription>Switch, add, import or back up characters.</SheetDescription>
          </div>
          <SheetClose render={<Button variant="ghost" size="icon" className="-mt-1 -mr-1 size-11 md:size-9" />}>
            <XIcon aria-hidden />
            <span className="sr-only">Close</span>
          </SheetClose>
        </SheetHeader>
        {active !== null && <CharactersPanel active={active} onClose={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

interface Feedback {
  error: string | null;
  message: string | null;
  warnings: string[];
}

const NO_FEEDBACK: Feedback = { error: null, message: null, warnings: [] };

/** Mounted only while the sheet is open, so the list is read from storage once per opening. */
function CharactersPanel({ active, onClose }: { active: ActiveCharacter; onClose(): void }) {
  const [characters, setCharacters] = useState<CharacterSummary[]>(listCharacters);
  const [feedback, setFeedback] = useState<Feedback>(NO_FEEDBACK);
  const [deleteTarget, setDeleteTarget] = useState<CharacterSummary | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const refresh = () => setCharacters(listCharacters());
  const fail = (error: string) => setFeedback({ ...NO_FEEDBACK, error });
  const say = (message: string, warnings: string[] = []) => setFeedback({ error: null, message, warnings });

  function select(c: CharacterSummary) {
    if (c.id === active.id) return onClose();
    if (active.actions.switchTo(c.id)) return onClose();
    refresh();
    fail(`Could not open ${labelOf(c.name)}: it can no longer be read`);
  }

  /** Saves a new character and makes it active; the sheet stays open to show the outcome. */
  function addAndActivate(doc: ProgenyDocument, prefix: string): boolean {
    try {
      const id = createCharacter(doc);
      if (active.actions.switchTo(id)) return true;
      fail(`${prefix}: saved, but it could not be opened`);
      return false;
    } catch (e) {
      fail(explain(prefix, e));
      return false;
    } finally {
      refresh();
    }
  }

  function newCharacter() {
    if (addAndActivate(blankDocument(), "Could not create a character")) say("Created a new character");
  }

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    let imported: Normalized;
    try {
      const text = await takeFile(e);
      if (text === null) return;
      imported = parseCharacterFile(text);
    } catch (err) {
      return fail(explain("Could not import", err));
    }
    const name = labelOf(imported.document.name ?? "");
    if (addAndActivate(imported.document, "Could not import")) say(`Imported ${name}`, imported.warnings);
  }

  function download() {
    const file = exportDocument(active.doc);
    downloadText(file.filename, file.text);
    say(`Downloaded ${file.filename}`);
  }

  function backUpAll() {
    const backup = buildBackup();
    const file = backupFile(backup);
    downloadText(file.filename, file.text);
    const skipped = characters.filter((c) => !c.readable).length;
    say(
      `Backed up ${plural(backup.characters.length, "character")}` +
        (skipped > 0 ? ` (${plural(skipped, "unreadable character")} left out)` : ""),
    );
  }

  async function restoreFile(e: ChangeEvent<HTMLInputElement>) {
    try {
      const text = await takeFile(e);
      if (text === null) return;
      const count = restoreBackup(readJsonFile(text));
      say(`Restored ${plural(count, "character")}`);
    } catch (err) {
      fail(explain("Could not restore", err));
    } finally {
      refresh();
    }
  }

  function askDelete(c: CharacterSummary) {
    setDeleteTarget(c);
    setConfirmOpen(true);
  }

  function confirmDelete() {
    if (deleteTarget === null) return;
    removeCharacter(deleteTarget.id);
    if (deleteTarget.id === active.id) active.actions.reload();
    setConfirmOpen(false);
    refresh();
    say(`Deleted ${labelOf(deleteTarget.name)}`);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <ul aria-label="Characters" className="space-y-2">
        {characters.map((c) => {
          const label = labelOf(c.name);
          const current = c.id === active.id;
          return (
            <li key={c.id} className="flex items-center gap-2">
              {c.readable ? (
                <button
                  type="button"
                  aria-current={current ? "true" : undefined}
                  onClick={() => select(c)}
                  className={cn(
                    TARGET,
                    "min-w-0 flex-1 truncate rounded-lg border px-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-clan",
                    current ? "border-clan bg-raised text-clan-text" : "border-border hover:bg-raised",
                  )}
                >
                  {label}
                </button>
              ) : (
                <div
                  className={cn(
                    TARGET,
                    "flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-dashed border-border px-3 text-muted-foreground",
                  )}
                >
                  <span className="truncate">{label}</span>
                  <span className="ml-auto shrink-0 rounded border border-border px-1.5 text-xs">Unreadable</span>
                </div>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete ${label}`}
                onClick={() => askDelete(c)}
                className="size-11 text-muted-foreground md:size-9"
              >
                <Trash2Icon aria-hidden />
              </Button>
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className={TARGET} onClick={newCharacter}>
          <PlusIcon aria-hidden />
          New character
        </Button>
        <FileButton label="Import file" icon={<UploadIcon aria-hidden />} onChange={importFile} />
        <Button variant="outline" className={TARGET} onClick={download}>
          <DownloadIcon aria-hidden />
          Download
        </Button>
        <Button variant="outline" className={TARGET} onClick={backUpAll}>
          <ArchiveIcon aria-hidden />
          Back up all
        </Button>
        <FileButton label="Restore backup" icon={<ArchiveRestoreIcon aria-hidden />} onChange={restoreFile} />
      </div>

      <p role="alert" className="whitespace-pre-line rounded-lg border border-destructive/50 px-3 py-2 text-destructive empty:hidden">
        {feedback.error}
      </p>
      <div role="status" className="space-y-2 empty:hidden">
        {feedback.message !== null && <p>{feedback.message}</p>}
        {feedback.warnings.length > 0 && (
          <ul aria-label="Import warnings" className="list-disc space-y-1 pl-5 text-muted-foreground">
            {feedback.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )}
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {labelOf(deleteTarget?.name ?? "")}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the character from this device. It cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={TARGET}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" className={TARGET} onClick={confirmDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** A file input styled as a button; the input itself carries the label (reachable by setInputFiles). */
function FileButton({
  label,
  icon,
  onChange,
}: {
  label: string;
  icon: ReactNode;
  onChange(e: ChangeEvent<HTMLInputElement>): void;
}) {
  return (
    <label
      className={cn(
        buttonVariants({ variant: "outline" }),
        TARGET,
        "relative cursor-pointer has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
      )}
    >
      <input type="file" accept={ACCEPT} className="sr-only" onChange={onChange} />
      {icon}
      {label}
    </label>
  );
}
