// Turns the rows of a sheet into BOQ rows, and says what is wrong with each.

import type { Role } from "../roles";
import { headerKey, headerUnit, normalizeDivisionCode, type Mapping, type Setup, type Sheet } from "./columns.ts";
import { clean, normalizeUnit, readQuantity, readRate, round, toMetres, type Cell } from "./numbers.ts";

/** What the preview needs to know about an item that is already in the BOQ */
export type BoqItem = {
  revit_element_id: string | null;
  division_code: string | null;
  description: string;
  unit: string;
  quantity: number;
  unit_rate: number;
};

export type ImportRow = {
  /** Row numbers in the file: more than one when rows were added up */
  lines: number[];
  revit_element_id: string | null;
  division_code: string | null;
  description: string;
  unit: string | null;
  quantity: number | null;
  unit_rate: number | null;
  /** The BOQ item with the same element ID: only its quantity will change */
  item: BoqItem | null;
  problems: string[];
  /** False when a problem keeps the row out of the import */
  ready: boolean;
};

export type Preview = { rows: ImportRow[]; skipped: { line: number; text: string }[]; canAddUp: boolean };

type Options = Omit<Setup, "header"> & { header: number; role: Role; addUp: boolean };

const TOTAL = /^(grand |sub[ -]?|sous[ -]?)?totals?( ?[:=]| ?$| (for|of|division|amount|carried|general)\b)/i;

const boqKey = (row: Pick<BoqItem, "division_code" | "description"> & { unit: string | null }) =>
  [row.division_code ?? "", clean(row.description), normalizeUnit(row.unit)].join("|").toLowerCase();

export function buildPreview(sheet: Sheet, items: BoqItem[], options: Options): Preview {
  const { header, mapping, decimal, role } = options;
  const headers = sheet.rows[header] ?? [];
  const headerKeys = headers.map(headerKey).join("|");
  const byId = new Map(items.flatMap((item) => (item.revit_element_id ? [[item.revit_element_id, item]] : [])));
  const withoutId = new Set(items.filter((item) => !item.revit_element_id).map(boqKey));
  const cellOf = (cells: Cell[], field: Exclude<keyof Mapping, "unit">) => {
    const column = mapping[field];
    return column === null ? null : cells[column];
  };

  const rows: ImportRow[] = [];
  const skipped: Preview["skipped"] = [];

  sheet.rows.slice(header + 1).forEach((cells, i) => {
    const line = sheet.firstLine + header + 1 + i;
    const texts = cells.map(clean).filter(Boolean);
    if (texts.length === 0) return;

    const quantityCell = clean(cellOf(cells, "quantity"));
    const unitCell = typeof mapping.unit === "number" ? clean(cells[mapping.unit]) : null;
    const isTitle = texts.length === 1 || (!quantityCell && unitCell === "" && !clean(cellOf(cells, "unit_rate")));
    if (isTitle || TOTAL.test(texts[0]) || cells.map(headerKey).join("|") === headerKeys) {
      skipped.push({ line, text: texts.join(", ") });
      return;
    }

    const problems: string[] = [];
    let ready = true;
    const stop = (problem: string) => {
      problems.push(problem);
      ready = false;
    };

    const revit_element_id = clean(cellOf(cells, "revit_element_id")) || null;
    const item = (revit_element_id && byId.get(revit_element_id)) || null;
    const description = clean(cellOf(cells, "description"));

    // Quantity, and the unit: its own column first, then the text beside the number, then the header
    const read = readQuantity(cellOf(cells, "quantity"), decimal);
    let quantity = read?.quantity ?? null;
    let unit = (typeof mapping.unit === "string" ? mapping.unit : unitCell && normalizeUnit(unitCell)) || null;
    if (unit && read?.unit && read.unit !== unit) stop(`The unit is ${unit}, but the quantity is in ${read.unit}`);
    unit ??= read?.unit ?? null;
    if (!unit && mapping.quantity !== null) {
      unit = headerUnit(headers[mapping.quantity]);
      if (quantity !== null) {
        const metres = toMetres(quantity, unit);
        quantity = round(metres.quantity);
        unit = metres.unit;
      } else if (unit === "mm" || unit === "cm") unit = "m";
    }

    if (!description) {
      if (item) problems.push("No description in the file");
      else stop("No description");
    }
    if (!quantityCell) stop("No quantity");
    else if (quantity === null) stop(`"${quantityCell}" is not a number`);
    else if (quantity === 0) stop("Quantity is zero");
    else if (quantity < 0) stop("Quantity is negative");
    if (item && unit && normalizeUnit(item.unit) !== unit) stop(`The BOQ has this item in ${item.unit}, the file in ${unit}`);
    if (!item && !unit) stop("No unit");
    if (mapping.revit_element_id !== null && !revit_element_id) stop("No element ID");

    // An Engineer imports quantities only. The database refuses a rate from them.
    let unit_rate: number | null = null;
    const rateCell = role === "Engineer" ? "" : clean(cellOf(cells, "unit_rate"));
    if (rateCell && rateCell !== "-") {
      unit_rate = readRate(cellOf(cells, "unit_rate"), decimal);
      if (!item && unit_rate === null) stop(`The rate "${rateCell}" is not a number`);
      if (!item && unit_rate !== null && unit_rate < 0) stop("The rate is negative");
    }

    const row: ImportRow = {
      lines: [line],
      revit_element_id,
      division_code: normalizeDivisionCode(cellOf(cells, "division_code")),
      description,
      unit,
      quantity,
      unit_rate,
      item,
      problems,
      ready,
    };
    if (!revit_element_id && ready && withoutId.has(boqKey(row))) {
      problems.push("Already in the BOQ, with no element ID to update it by");
      row.ready = false;
    }
    rows.push(row);
  });

  return { ...joinRepeated(rows, options.addUp), skipped };
}

/** The same element ID twice: add the rows up when asked to and they are the same item, else mark them. */
function joinRepeated(rows: ImportRow[], addUp: boolean) {
  const groups = Map.groupBy(rows, (row) => row.revit_element_id);
  groups.delete(null);

  let canAddUp = false;
  const gone = new Set<ImportRow>();
  for (const [, group] of groups) {
    if (group.length === 1) continue;
    const [first] = group;
    const sameItem = group.every(
      (row) =>
        (row.ready || row.quantity === 0) &&
        row.unit === first.unit &&
        row.description === first.description &&
        row.unit_rate === first.unit_rate &&
        row.division_code === first.division_code,
    );
    const quantity = round(group.reduce((sum, row) => sum + (row.quantity ?? 0), 0));
    if (sameItem && quantity > 0) canAddUp = true;

    if (addUp && sameItem && quantity > 0) {
      group.slice(1).forEach((row) => gone.add(row));
      Object.assign(first, { lines: group.flatMap((row) => row.lines), quantity, ready: true });
      first.problems = first.problems.filter((problem) => problem !== "Quantity is zero");
    } else {
      for (const row of group) {
        const others = group.filter((other) => other !== row).map((other) => other.lines[0]);
        const more = others.length > 3 ? ` and ${others.length - 3} more` : "";
        row.problems.unshift(`Same element ID as row ${others.slice(0, 3).join(", ")}${more}`);
        row.ready = false;
      }
    }
  }
  return { rows: rows.filter((row) => !gone.has(row)), canAddUp };
}

/** What public.import_boq_items takes */
export const toItems = (rows: ImportRow[]) =>
  rows
    .filter((row) => row.ready)
    .map(({ revit_element_id, division_code, description, unit, quantity, unit_rate }) => ({
      revit_element_id,
      division_code,
      description,
      unit,
      quantity,
      unit_rate,
    }));
