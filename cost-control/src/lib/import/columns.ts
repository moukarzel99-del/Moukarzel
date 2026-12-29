// Finds the header row of a sheet and guesses which column is which.

import type { Database } from "@/utils/supabase/database.types";
import { clean, detectDecimal, normalizeUnit, readQuantity, type Cell, type Decimal } from "./numbers.ts";

export type Sheet = {
  name: string;
  /** Row number of rows[0] in the file, counted from 1 */
  firstLine: number;
  rows: Cell[][];
};

export type Source = Exclude<Database["public"]["Enums"]["quantity_source"], "Manual">;

/** A column number, or null for none. A unit can also be the same text for every row. */
export type Mapping = {
  revit_element_id: number | null;
  division_code: number | null;
  description: number | null;
  unit: number | string | null;
  quantity: number | null;
  unit_rate: number | null;
};
export type Field = keyof Mapping;

export type Setup = { header: number; mapping: Mapping; decimal: Decimal };

// The best header for each field comes first
const HEADERS: Record<Field, string[]> = {
  revit_element_id: [
    "revit element id", "element id", "elementid", "revit id", "ifcguid", "ifc guid", "unique id", "type mark", "mark", "item code",
  ],
  division_code: [
    "division code", "csi code", "csi division", "csi", "csi section", "csi masterformat", "masterformat", "division",
    "assembly code", "uniformat", "uniformat code", "keynote",
  ],
  description: [
    "description", "item description", "work description", "description of work", "description of works", "family and type",
    "family type", "type", "assembly description", "type name", "family", "designation", "item", "name",
  ],
  unit: ["unit", "units", "uom", "unit of measure", "unit of measurement", "u m", "unite"],
  quantity: ["qty", "quantity", "quantities", "total qty", "total quantity", "boq qty", "boq quantity", "area", "volume", "length", "count"],
  unit_rate: ["rate", "unit rate", "unit price", "unit cost", "price", "cost"],
};
const OTHER_HEADERS = ["amount", "total", "total amount", "total price", "total cost", "item no", "no", "level", "width", "height", "comments", "remarks"];
const REVIT_HEADERS = ["family and type", "family type", "family", "type mark", "assembly code", "element id", "elementid", "count"];
const KNOWN = new Set([...Object.values(HEADERS).flat(), ...OTHER_HEADERS]);

// For headers with extra words, such as "Net Qty to site"
const LOOSE: [Field, RegExp][] = [
  ["quantity", /\b(qty|quantity)\b/],
  ["unit_rate", /\b(rate|unit price|unit cost)\b/],
  ["description", /\bdescription\b/],
  ["division_code", /\b(csi|division)\b/],
  ["unit", /\bunit\b/],
];

/** "Unit Rate (USD)" -> "unit rate" */
export const headerKey = (cell: Cell) =>
  clean(cell)
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/é/g, "e")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(usd|eur|lbp)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The unit a quantity column is in, from its header: "Area" and "Qty (m²)" are m2. */
export function headerUnit(cell: Cell): string | null {
  const inBrackets = clean(cell).match(/[([]([^)\]]+)[)\]]/)?.[1];
  if (inBrackets) return normalizeUnit(inBrackets);
  return { area: "m2", volume: "m3", length: "m", count: "no" }[headerKey(cell)] ?? null;
}

const looseField = (key: string) => (key.length <= 40 ? LOOSE.find(([, words]) => words.test(key))?.[0] : undefined);

/** Exports often start with a title, so the headers are the row with the most known names. */
function scoreHeaders(rows: Cell[][]): { row: number; score: number } {
  let best = { row: -1, score: 2 };
  rows.slice(0, 40).forEach((cells, row) => {
    const keys = new Set(cells.map(headerKey).filter(Boolean));
    let score = 0;
    for (const key of keys) score += KNOWN.has(key) ? 2 : looseField(key) ? 1 : 0;
    if (score > best.score) best = { row, score };
  });
  return best;
}

export function findHeader(rows: Cell[][]): number {
  const { row } = scoreHeaders(rows);
  if (row >= 0) return row;
  return Math.max(0, rows.findIndex((cells) => cells.filter((cell) => clean(cell)).length > 1));
}

/** The sheet to show first: the one whose headers look most like a BOQ or a schedule */
export function findSheet(sheets: Sheet[]): number {
  const scores = sheets.map((sheet) => scoreHeaders(sheet.rows).score);
  return scores.indexOf(Math.max(...scores));
}

/** Guesses the columns. `unitOf` gives the BOQ's unit for an element ID, to tell Area from Volume. */
export function guessSetup(sheet: Sheet, unitOf: (id: string) => string | undefined, header = findHeader(sheet.rows)): Setup {
  const keys = (sheet.rows[header] ?? []).map(headerKey);
  const body = sheet.rows.slice(header + 1).filter((cells) => cells.filter((cell) => clean(cell)).length > 1);
  const filled = (column: number) => body.filter((cells) => clean(cells[column])).length;

  const candidates = (field: Field) => {
    const exact = HEADERS[field].flatMap((name) => keys.flatMap((key, column) => (key === name ? [column] : [])));
    const loose = keys.flatMap((key, column) => (!KNOWN.has(key) && looseField(key) === field ? [column] : []));
    return [...exact, ...loose];
  };
  // The first good header, unless its column is mostly empty and another one is not
  const pick = (field: Field) => {
    const columns = candidates(field);
    return columns.find((column) => filled(column) * 2 >= body.length) ?? columns.find((column) => filled(column) > 0) ?? columns[0] ?? null;
  };

  const revit_element_id = pick("revit_element_id");
  let division_code = pick("division_code");
  if (division_code === null && revit_element_id !== null && keys[revit_element_id] === "item code") {
    const codes = body.map((cells) => normalizeDivisionCode(cells[revit_element_id])).filter(Boolean);
    const csi = codes.filter((code) => /^\d\d \d\d \d\d/.test(code!));
    if (csi.length * 2 > codes.length) division_code = revit_element_id;
  }

  const numbers = [...candidates("quantity"), ...candidates("unit_rate")];
  const decimal = detectDecimal(body.flatMap((cells) => numbers.map((column) => cells[column])));

  const quantities = candidates("quantity").map((column) => {
    const read = body.map((cells) => readQuantity(cells[column], decimal));
    const inBoqUnit = body.filter((cells, i) => {
      const unit = revit_element_id === null ? undefined : unitOf(clean(cells[revit_element_id]));
      return unit && read[i]?.quantity && (read[i].unit ?? headerUnit(sheet.rows[header][column])) === normalizeUnit(unit);
    }).length;
    return { column, inBoqUnit, used: read.filter((value) => value?.quantity).length };
  });
  const isPlainQuantity = (column: number) => !["area", "volume", "length", "count"].includes(keys[column]);
  const quantity =
    quantities.find(({ column, used }) => isPlainQuantity(column) && used > 0) ??
    quantities.filter(({ inBoqUnit }) => inBoqUnit > 0).sort((a, b) => b.inBoqUnit - a.inBoqUnit)[0] ??
    quantities.find(({ used }) => used * 2 >= body.length) ??
    quantities.find(({ used }) => used > 0) ??
    quantities[0];

  return {
    header,
    decimal,
    mapping: {
      revit_element_id,
      division_code,
      description: pick("description"),
      unit: pick("unit"),
      quantity: quantity?.column ?? null,
      unit_rate: pick("unit_rate"),
    },
  };
}

/** A Revit schedule has Revit's own headers and no Qty column. */
export function guessSource(headers: Cell[]): Source {
  const keys = headers.map(headerKey);
  const boq = keys.some((key) => ["qty", "quantity", "amount"].includes(key) || looseField(key) === "quantity");
  return !boq && keys.some((key) => REVIT_HEADERS.includes(key)) ? "Revit" : "Excel";
}

/**
 * "033000", "03-30-00" and "03 30 00 - Concrete" are "03 30 00"; "Division 3" is "03".
 * An assembly code loses its title: "B2010 - Exterior Walls" is "B2010". Anything else stays as typed.
 */
export function normalizeDivisionCode(cell: Cell): string | null {
  // Excel drops the zero in front of a code stored as a number: 33000 is 03 30 00
  const text = typeof cell === "number" && /^\d{5}$/.test(String(cell)) ? `0${cell}` : clean(cell);
  const code = text.replace(/^(csi|masterformat)\s+/i, "").replace(/^(division|div\.?|section)\s*/i, "");
  const section = code.match(/^(\d\d)[ -]?(\d\d)[ -]?(\d\d)(?:\.(\d\d))?(?!\d)/);
  if (section) return `${section[1]} ${section[2]} ${section[3]}${section[4] ? `.${section[4]}` : ""}`;
  const division = code.match(/^(\d{1,2})(?=$| ?[-–:] ?\D| [a-z])/i);
  if (division) return division[1].padStart(2, "0");
  const assembly = code.match(/^([A-Z]\d{2,}(?:\.\d+)*)(?= ?[-–:] | [a-z])/i);
  return (assembly?.[1] ?? text) || null;
}
