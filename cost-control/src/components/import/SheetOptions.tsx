"use client";

import type { ReactNode } from "react";
import { clean, type Decimal } from "@/lib/import/numbers";
import type { Sheet } from "@/lib/import/columns";
import type { View } from "./ImportBoq";
import { plural } from "./text";

type Props = {
  sheets: Sheet[];
  view: View;
  canAddUp: boolean;
  onSheet: (sheet: number) => void;
  onHeader: (header: number) => void;
  onChange: (change: Partial<Pick<View, "decimal" | "addUp">>) => void;
};

export const selectClass = "mt-1.5 block h-11 w-full cursor-pointer border border-line-strong bg-surface px-2 disabled:cursor-not-allowed disabled:bg-paper disabled:text-muted";

export function SheetOptions({ sheets, view, canAddUp, onSheet, onHeader, onChange }: Props) {
  const { rows, firstLine } = sheets[view.sheet];
  const { quantity, unit_rate } = view.mapping;
  const writtenNumbers = rows.slice(view.header + 1).some((cells) =>
    [quantity, unit_rate].some((column) => column !== null && typeof cells[column] === "string" && /\d[.,]\d/.test(cells[column])),
  );

  return (
    <section className="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {sheets.length > 1 && (
        <Choice label="Sheet to import">
          <select value={view.sheet} onChange={(event) => onSheet(Number(event.target.value))} className={selectClass}>
            {sheets.map((sheet, i) => (
              <option key={sheet.name} value={i}>
                {sheet.name} ({plural(sheet.rows.length, "row")})
              </option>
            ))}
          </select>
        </Choice>
      )}
      <Choice label="Row with the column names">
        <select value={view.header} onChange={(event) => onHeader(Number(event.target.value))} className={selectClass}>
          {rows.slice(0, Math.max(20, view.header + 1)).map((cells, i) => {
            const names = cells.map(clean).filter(Boolean).join(", ");
            return names ? (
              <option key={i} value={i}>
                Row {firstLine + i}: {names.length > 60 ? `${names.slice(0, 60)}…` : names}
              </option>
            ) : null;
          })}
        </select>
      </Choice>
      {writtenNumbers && (
        <Choice label="How the file writes numbers">
          <select value={view.decimal} onChange={(event) => onChange({ decimal: event.target.value as Decimal })} className={selectClass}>
            <option value=".">1,234.50 (decimal point)</option>
            <option value=",">1.234,50 (decimal comma)</option>
          </select>
        </Choice>
      )}
      {canAddUp && (
        <label className="flex items-start gap-3 sm:col-span-2 lg:col-span-3">
          <input
            type="checkbox"
            checked={view.addUp}
            onChange={(event) => onChange({ addUp: event.target.checked })}
            className="mt-1 size-4 accent-brand"
          />
          <span>
            <span className="font-medium">Add up rows with the same element ID</span>
            <span className="block text-sm text-muted">For schedules that list each wall or door on its own row</span>
          </span>
        </label>
      )}
    </section>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}
