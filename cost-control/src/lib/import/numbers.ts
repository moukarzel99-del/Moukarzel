// Turns what Revit and Excel write into plain numbers and units: "1,234.50 m²" becomes 1234.5 and "m2".

export type Cell = string | number | boolean | null | undefined;
export type Decimal = "." | ",";

export const clean = (cell: Cell) => String(cell ?? "").replace(/\s+/g, " ").trim();

const SPELLINGS: Record<string, string> = {
  m2: "m2 sqm sm sqmt squaremetre squaremetres squaremeter squaremeters",
  m3: "m3 cum cbm cumt cubicmetre cubicmetres cubicmeter cubicmeters",
  m: "m lm ml rm mtr lmt linm metre metres meter meters linearmetre linearmetres linearmeter linearmeters",
  mm: "mm",
  cm: "cm",
  no: "no nos nr ea each pc pcs piece pieces unit units u number count",
  kg: "kg kgs kilogram kilograms",
  tonne: "tonne tonnes t ton tons mt",
  ls: "ls lumpsum lsum sum",
  sf: "sf sqft ft2 squarefoot squarefeet",
  cf: "cf cuft ft3 cubicfoot cubicfeet",
  lf: "lf ft lft linft linearfoot linearfeet",
};
const UNITS = new Map(Object.entries(SPELLINGS).flatMap(([unit, words]) => words.split(" ").map((word) => [word, unit])));

/** Units offered in the column mapper, spelled the way the BOQ stores them */
export const COMMON_UNITS = ["m2", "m3", "m", "no", "kg", "tonne", "ls"];

/** "m²", "SQM" and "sq.m" are all "m2". A unit this list does not know stays as typed. */
export function normalizeUnit(cell: Cell): string {
  const text = clean(cell);
  const key = text.toLowerCase().replace(/²/g, "2").replace(/³/g, "3").replace(/[\s.^]/g, "");
  return UNITS.get(key) ?? text;
}

const isKnownUnit = (text: string) => new Set(UNITS.values()).has(normalizeUnit(text));

const DIGITS = /\d[\d.,'’ ]*\d|\d/;

/** Works out from a whole column whether "1,234" style or "1.234" style is used. */
export function detectDecimal(cells: Cell[]): Decimal {
  let commas = 0;
  let points = 0;
  for (const cell of cells) {
    if (typeof cell !== "string") continue;
    const marks = clean(cell).match(DIGITS)?.[0].match(/[.,]\d*/g) ?? [];
    if (marks.length === 0) continue;
    const last = marks[marks.length - 1];
    const mixed = new Set(marks.map((mark) => mark[0])).size === 2;
    let decimal: string | null = null;
    if (mixed) decimal = last[0];
    else if (marks.length > 1) decimal = last[0] === "," ? "." : ",";
    else if (last.length !== 4) decimal = last[0]; // "12,5" is clear; "1,234" could be either
    if (decimal === ",") commas++;
    if (decimal === ".") points++;
  }
  return commas > points ? "," : ".";
}

/** Reads one number, with the text around it. Null when it is not clearly one number. */
function readNumber(cell: Cell, decimal: Decimal): { value: number; before: string; after: string } | null {
  if (typeof cell === "number") return Number.isFinite(cell) ? { value: cell, before: "", after: "" } : null;
  const parts = clean(cell).match(/^([^\d.,+\-−(]*)(\(?)([+\-−]?) ?([.,]?\d(?:[\d.,'’ ]*\d)?)\)?[. ]*(.*)$/);
  if (!parts) return null;
  const [, before, bracket, sign, digits, after] = parts;

  const [group, point] = decimal === "." ? [",", "\\."] : ["\\.", ","];
  const number = digits.match(new RegExp(`^(\\d+|\\d{1,3}(?:[ '’${group}]\\d{3})+)?(?:${point}(\\d+))?$`));
  if (!number) return null;
  const value = Number(`${(number[1] ?? "0").replace(/\D/g, "")}.${number[2] ?? "0"}`);
  return { value: bracket || (sign && sign !== "+") ? -value : value, before: before.trim(), after };
}

const TO_METRES: Record<string, number> = { mm: 0.001, cm: 0.01 };

/** Lengths in mm and cm become metres, the unit a BOQ uses. */
export function toMetres(quantity: number, unit: string | null): { quantity: number; unit: string | null } {
  const factor = unit ? TO_METRES[unit] : undefined;
  return factor ? { quantity: quantity * factor, unit: "m" } : { quantity, unit };
}

/** "12.5 m²", "LM 40" or 12.5. Null when the cell holds something else, such as "<varies>". */
export function readQuantity(cell: Cell, decimal: Decimal): { quantity: number; unit: string | null } | null {
  const number = readNumber(cell, decimal);
  if (!number) return null;
  const { value, before, after } = number;
  if (before && (after || !isKnownUnit(before))) return null;
  const unit = before || after;
  if (unit && !isKnownUnit(unit) && /\d/.test(unit)) return null; // "2 x 4", "12' - 6""
  const metres = toMetres(value, unit ? normalizeUnit(unit) : null);
  return { quantity: round(metres.quantity), unit: metres.unit };
}

/** "$1,200.00", "168 USD/m3" or 168 */
export function readRate(cell: Cell, decimal: Decimal): number | null {
  const number = readNumber(cell, decimal);
  if (!number || !/^\D*(m[23])?$/i.test(number.after)) return null;
  return Math.round(number.value * 100) / 100;
}

/** The BOQ keeps three decimals. */
export const round = (quantity: number) => Math.round(quantity * 1000) / 1000;
