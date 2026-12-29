"use client";

import { useId } from "react";
import { headerUnit, normalizeDivisionCode, type Field, type Mapping, type Sheet } from "@/lib/import/columns";
import { clean, COMMON_UNITS, normalizeUnit, readQuantity, toMetres } from "@/lib/import/numbers";
import type { Role } from "@/lib/roles";
import type { View } from "./ImportBoq";
import { selectClass } from "./SheetOptions";
import { columnLetter, figure } from "./text";

const FIELDS: { field: Field; label: string; none: string }[] = [
  { field: "revit_element_id", label: "Element ID", none: "None: add every row as new" },
  { field: "division_code", label: "Division code", none: "None: leave empty" },
  { field: "description", label: "Description", none: "None" },
  { field: "unit", label: "Unit", none: "Taken from the quantity" },
  { field: "quantity", label: "Quantity", none: "Choose a column" },
  { field: "unit_rate", label: "Unit rate", none: "None: set it later" },
];

type Props = { sheet: Sheet; view: View; role: Role; onChange: (mapping: Mapping) => void };

export function ColumnMapper({ sheet, view, role, onChange }: Props) {
  const { header, mapping } = view;
  const id = useId(); // Next.js keeps other pages hidden in the document, so a plain id could be there twice
  const headers = sheet.rows[header] ?? [];
  const width = Math.max(...sheet.rows.slice(header, header + 200).map((cells) => cells.length));
  const names = Array.from({ length: width }, (_, column) => {
    const name = clean(headers[column]);
    const repeated = headers.filter((other) => clean(other) === name).length > 1;
    return name && !repeated ? name : `${name || "No name"} (column ${columnLetter(column)})`;
  });
  const used = new Set<Mapping[Field]>(Object.values(mapping));
  const unused = names.filter((_, column) => clean(headers[column]) && !used.has(column));

  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">Match the columns</h2>
      <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        {FIELDS.map(({ field, label, none }) => {
          const rateOfEngineer = field === "unit_rate" && role === "Engineer";
          const value = rateOfEngineer ? null : mapping[field];
          return (
            <div key={field}>
              <label htmlFor={`${id}${field}`} className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{label}</span>
                <code className="text-xs text-muted">{field}</code>
              </label>
              <select
                id={`${id}${field}`}
                name={field}
                value={value ?? ""}
                disabled={rateOfEngineer}
                aria-describedby={`${id}${field}-example`}
                onChange={(event) => {
                  const picked = event.target.value;
                  onChange({ ...mapping, [field]: picked === "" ? null : /^\d+$/.test(picked) ? Number(picked) : picked });
                }}
                className={selectClass}
              >
                <option value="">{rateOfEngineer ? "A QS or PM sets the rate" : none}</option>
                <optgroup label="Columns in the file">
                  {names.map((name, column) => (
                    <option key={column} value={column}>
                      {name}
                    </option>
                  ))}
                </optgroup>
                {field === "unit" && (
                  <optgroup label="The same unit for every row">
                    {COMMON_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <p id={`${id}${field}-example`} className="mt-1 min-h-5 truncate text-sm text-muted">
                {rateOfEngineer ? "" : example(field, sheet, view)}
              </p>
            </div>
          );
        })}
      </div>
      {unused.length > 0 && <p className="mt-2 text-sm text-muted">Not imported: {unused.join(", ")}.</p>}
    </section>
  );
}

/** The first values of the chosen column. For a quantity, what one of them becomes. */
function example(field: Field, sheet: Sheet, { header, mapping, decimal }: View): string {
  const column = mapping[field];
  if (typeof column !== "number") return "";
  const cells = sheet.rows
    .slice(header + 1, header + 200)
    .filter((row) => row.filter((cell) => clean(cell)).length > 1 && clean(row[column]))
    .map((row) => row[column]);
  if (cells.length === 0) return "This column is empty";

  if (field === "quantity") {
    const cell = cells.find((cell) => readQuantity(cell, decimal)?.quantity);
    const read = cell === undefined ? null : readQuantity(cell, decimal);
    if (!read) return "No numbers in this column";
    const { quantity, unit } = read.unit ? read : toMetres(read.quantity, headerUnit(sheet.rows[header][column]));
    return typeof cell === "string" ? `“${clean(cell)}” becomes ${figure(quantity)} ${unit ?? ""}` : `For example ${figure(quantity)} ${unit ?? ""}`;
  }
  const show = { unit: normalizeUnit, division_code: normalizeDivisionCode }[field as string] ?? clean;
  return `For example ${[...new Set(cells.map(show))].slice(0, 3).join(", ")}`;
}
