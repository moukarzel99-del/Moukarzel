"use client";

import { useState } from "react";
import type { ImportRow, Preview } from "@/lib/import/rows";
import { figure, plural } from "./text";

const PAGE = 100;

const isNew = (row: ImportRow) => row.ready && !row.item;
const isChange = (row: ImportRow) => row.ready && row.item !== null && row.item.quantity !== row.quantity;
const isSame = (row: ImportRow) => row.ready && row.item !== null && row.item.quantity === row.quantity;

const FILTERS: { name: string; shows: (row: ImportRow) => boolean }[] = [
  { name: "All rows", shows: () => true },
  { name: "Problems", shows: (row) => row.problems.length > 0 },
  { name: "Quantity changes", shows: isChange },
  { name: "New items", shows: isNew },
  { name: "No change", shows: isSame },
];

export function PreviewTable({ preview, hasIds }: { preview: Preview; hasIds: boolean }) {
  const [filter, setFilter] = useState(FILTERS[0].name);
  const [limit, setLimit] = useState(PAGE);
  const counts = new Map(FILTERS.map(({ name, shows }) => [name, preview.rows.filter(shows).length]));
  // The chosen filter can become empty when the columns change
  const active = FILTERS.find(({ name }) => name === filter && counts.get(name)) ?? FILTERS[0];
  const rows = preview.rows.filter(active.shows);

  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">Check the rows</h2>
      {!hasIds && (
        <p className="mt-3 border-l-4 border-warning bg-warning-tint px-3 py-2">
          Without an element ID, every row is added as a new item, and a later import cannot update it.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.filter(({ name }) => name === "All rows" || counts.get(name)).map(({ name }) => (
          <button
            key={name}
            type="button"
            aria-pressed={active.name === name}
            onClick={() => {
              setFilter(name);
              setLimit(PAGE);
            }}
            className="h-9 border border-line-strong bg-surface px-3 hover:bg-paper aria-pressed:border-brand aria-pressed:bg-tint aria-pressed:font-medium"
          >
            {name} <span className="tabular-nums">{counts.get(name)!.toLocaleString("en")}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto border border-line-strong bg-surface">
        <table className="w-full min-w-5xl text-left text-sm">
          <thead className="border-b border-line-strong bg-paper">
            <tr className="*:px-3 *:py-2.5 *:align-bottom *:font-medium">
              <th scope="col">Row</th>
              <th scope="col">Element ID</th>
              <th scope="col">Code</th>
              <th scope="col">Description</th>
              <th scope="col">Unit</th>
              <th scope="col" className="text-right">
                In the BOQ
              </th>
              <th scope="col" className="text-right">
                In the file
              </th>
              <th scope="col" className="text-right">
                Unit rate
              </th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.slice(0, limit).map((row) => (
              <Row key={row.lines[0]} row={row} />
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-4">No rows below the column names.</p>}
      </div>

      {rows.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className="mt-3 h-10 border border-line-strong bg-surface px-4 hover:bg-paper">
          Show {Math.min(PAGE, rows.length - limit)} more of {(rows.length - limit).toLocaleString("en")}
        </button>
      )}
      {preview.skipped.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-muted">{plural(preview.skipped.length, "row")} skipped (titles and totals)</summary>
          <ul className="mt-2 grid gap-1">
            {preview.skipped.slice(0, 200).map(({ line, text }) => (
              <li key={line} className="break-words">
                Row {line}: {text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Row({ row }: { row: ImportRow }) {
  const { item } = row;
  // An item that is already in the BOQ keeps everything but its quantity, so show what stays
  const description = item?.description ?? row.description;
  const rate = item?.unit_rate ?? row.unit_rate;
  const tint = row.ready ? (row.problems.length > 0 ? "bg-warning-tint" : "") : "bg-danger-tint";

  return (
    <tr className={`*:px-3 *:py-2.5 *:align-top ${tint}`}>
      <td className="text-muted tabular-nums">{row.lines.length > 3 ? `${row.lines[0]} and ${row.lines.length - 1} more` : row.lines.join(", ")}</td>
      <td className="font-medium break-words">{row.revit_element_id ?? <Missing />}</td>
      <td className="whitespace-nowrap">{(item ? item.division_code : row.division_code) ?? <Missing />}</td>
      <td className="max-w-md break-words">
        {description || <Missing />}
        {item && row.description && row.description !== item.description && (
          <span className="block text-muted">In the file: {row.description}</span>
        )}
      </td>
      <td>{(item ? item.unit : row.unit) ?? <Missing />}</td>
      <td className="text-right tabular-nums">{item ? figure(item.quantity) : <Missing />}</td>
      <td className="text-right font-medium tabular-nums">{row.quantity === null ? <Missing /> : figure(row.quantity)}</td>
      <td className="text-right tabular-nums">{rate ? figure(rate, 2) : <span className="text-muted">Not set</span>}</td>
      <td className="min-w-44">
        {row.problems.map((problem) => (
          <span key={problem} className={`block font-medium ${row.ready ? "" : "text-danger"}`}>
            {problem}
          </span>
        ))}
        {isNew(row) && "New item"}
        {isChange(row) && "Quantity changes"}
        {isSame(row) && <span className="text-muted">No change</span>}
      </td>
    </tr>
  );
}

const Missing = () => <span className="text-muted">–</span>;
