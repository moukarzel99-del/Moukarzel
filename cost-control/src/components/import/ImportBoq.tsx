"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { findSheet, guessSetup, guessSource, type Setup, type Sheet } from "@/lib/import/columns";
import type { WorkerAnswer } from "@/lib/import/read-file.worker";
import { buildPreview, toItems, type BoqItem } from "@/lib/import/rows";
import type { Role } from "@/lib/roles";
import { createClient } from "@/utils/supabase/client";
import { ColumnMapper } from "./ColumnMapper";
import { DropZone, FileButton } from "./DropZone";
import { PreviewTable } from "./PreviewTable";
import { SheetOptions } from "./SheetOptions";
import { plural } from "./text";

const FILE_TYPES = [".xlsx", ".xls", ".csv", ".txt"];
const MAX_MEGABYTES = 20;
const MAX_ROWS = 20_000;

type Props = { projectId: string; role: Role; items: BoqItem[] };
type Opened = { name: string; sheets: Sheet[] };
export type View = Setup & { sheet: number; addUp: boolean };
type Saved = { added: number; updated: number; unchanged: number; leftOut: number };

export function ImportBoq({ projectId, role, items }: Props) {
  const router = useRouter();
  const [file, setFile] = useState<Opened | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [saving, startSaving] = useTransition();
  const worker = useRef<Worker>(null);
  useEffect(() => () => worker.current?.terminate(), []);

  const units = useMemo(() => new Map(items.map((item) => [item.revit_element_id, item.unit])), [items]);
  const guess = (sheets: Sheet[], sheet: number, header?: number): View => ({
    ...guessSetup(sheets[sheet], (id) => units.get(id), header),
    sheet,
    addUp: false,
  });

  function open(picked: File) {
    worker.current?.terminate();
    setFile(null);
    setView(null);
    setSaved(null);
    setProblem(null);
    setReading(null);
    if (!FILE_TYPES.some((type) => picked.name.toLowerCase().endsWith(type))) {
      return setProblem(`${picked.name} is not an Excel or CSV file. Use .xlsx, .xls or .csv.`);
    }
    if (picked.size > MAX_MEGABYTES * 1024 * 1024) {
      return setProblem(`${picked.name} is larger than ${MAX_MEGABYTES} MB. Split it into smaller files.`);
    }

    setReading(picked.name);
    const reader = new Worker(new URL("../../lib/import/read-file.worker.ts", import.meta.url), { type: "module" });
    worker.current = reader;
    reader.onmessage = ({ data }: MessageEvent<WorkerAnswer>) => {
      reader.terminate();
      setReading(null);
      if ("problem" in data) return setProblem(data.problem);
      setFile({ name: picked.name, sheets: data.sheets });
      setView(guess(data.sheets, findSheet(data.sheets)));
    };
    reader.onerror = () => {
      reader.terminate();
      setReading(null);
      setProblem("This file could not be read. Reload the page and try again.");
    };
    reader.postMessage(picked);
  }

  const sheet = file && view ? file.sheets[view.sheet] : null;
  const tooLong = sheet !== null && sheet.rows.length > MAX_ROWS;
  const preview = useMemo(
    () => (sheet && view && view.mapping.quantity !== null && !tooLong ? buildPreview(sheet, items, { ...view, role }) : null),
    [sheet, view, items, role, tooLong],
  );
  const ready = preview?.rows.filter((row) => row.ready) ?? [];

  function save() {
    if (!sheet || !view || !preview) return;
    setProblem(null);
    startSaving(async () => {
      const { data, error } = await createClient().rpc("import_boq_items", {
        target_project: projectId,
        items: toItems(preview.rows),
        source: guessSource(sheet.rows[view.header]),
      });
      // Read the BOQ again, so the next preview compares with what is saved now
      router.refresh();
      if (error) return setProblem(explain(error));
      setSaved({ ...data[0], leftOut: preview.rows.length - ready.length });
      setFile(null);
      setView(null);
    });
  }

  return (
    <div className="mt-8">
      {problem && (
        <p role="alert" className="mb-6 border-l-4 border-danger bg-danger-tint px-3 py-2">
          {problem}
        </p>
      )}
      {saved && <Result {...saved} />}

      {file && view && sheet ? (
        <>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border border-line-strong bg-surface p-4">
            <p className="min-w-0">
              <span className="font-medium break-all">{file.name}</span>
              <span className="block text-sm text-muted">
                {guessSource(sheet.rows[view.header]) === "Revit" ? "Read as a Revit schedule" : "Read as an Excel BOQ"}
              </span>
            </p>
            <div className="ml-auto">
              <FileButton accept={FILE_TYPES} disabled={saving} onFile={open}>
                Choose another file
              </FileButton>
            </div>
          </div>

          <SheetOptions
            sheets={file.sheets}
            view={view}
            canAddUp={preview?.canAddUp ?? false}
            onSheet={(next) => setView(guess(file.sheets, next))}
            onHeader={(next) => setView(guess(file.sheets, view.sheet, next))}
            onChange={(change) => setView({ ...view, ...change })}
          />
          <ColumnMapper sheet={sheet} view={view} role={role} onChange={(mapping) => setView({ ...view, mapping })} />

          {tooLong && (
            <p role="alert" className="mt-8 border-l-4 border-danger bg-danger-tint px-3 py-2">
              This sheet has {sheet.rows.length.toLocaleString("en")} rows. Import up to {MAX_ROWS.toLocaleString("en")} at a time.
            </p>
          )}
          {view.mapping.quantity === null && <p className="mt-8">Choose the quantity column to see the rows.</p>}
          {preview && (
            <>
              <PreviewTable key={`${file.name} ${view.sheet} ${view.header}`} preview={preview} hasIds={view.mapping.revit_element_id !== null} />
              <div className="sticky bottom-0 mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border border-line-strong bg-surface p-4">
                <p>
                  <span className="font-medium">
                    {ready.length > 0 ? `${plural(ready.length, "row")} ready to import.` : "No rows are ready to import."}
                  </span>{" "}
                  {preview.rows.length > ready.length && `${plural(preview.rows.length - ready.length, "row")} with problems will be left out.`}
                </p>
                <button
                  type="button"
                  onClick={save}
                  disabled={saving || ready.length === 0}
                  className="h-11 bg-brand px-5 font-medium text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Upsert to Project BOQ"}
                </button>
              </div>
            </>
          )}
        </>
      ) : (
        <DropZone accept={FILE_TYPES} reading={reading} onFile={open} />
      )}
      <DropAnywhere onFile={open} disabled={saving} />
    </div>
  );
}

/** A file dropped beside the box would otherwise replace the page. */
function DropAnywhere({ onFile, disabled }: { onFile: (file: File) => void; disabled: boolean }) {
  const drop = useEffectEvent((event: DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer?.files[0];
    if (file && !disabled) onFile(file);
  });
  useEffect(() => {
    const allow = (event: DragEvent) => event.preventDefault();
    const onDrop = (event: DragEvent) => drop(event);
    window.addEventListener("dragover", allow);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", allow);
      window.removeEventListener("drop", onDrop);
    };
  }, []);
  return null;
}

function Result({ added, updated, unchanged, leftOut }: Saved) {
  const parts = [
    updated > 0 && `${plural(updated, "quantity", "quantities")} updated`,
    added > 0 && `${plural(added, "new item")} added`,
    unchanged > 0 && `${plural(unchanged, "item")} unchanged`,
    leftOut > 0 && `${plural(leftOut, "row")} left out`,
  ].filter(Boolean);
  return (
    <div role="status" className="mb-6 border-l-4 border-brand bg-tint px-4 py-3">
      <p className="font-medium">The BOQ is saved</p>
      <p>{parts.join(", ")}.</p>
    </div>
  );
}

function explain(error: { code?: string; message: string }): string {
  if (error.code === "42501") return "Nothing was saved: your account may not do this. Log in again, or ask a PM to check your role.";
  if (error.code?.startsWith("PGRST30")) return "Nothing was saved: your session has ended. Log in again.";
  if (!error.code) return "The connection was lost. The rows below now show what is in the BOQ, so check them and try again.";
  console.error("Import failed", error);
  return `Nothing was saved. The database answered: ${error.message}`;
}
