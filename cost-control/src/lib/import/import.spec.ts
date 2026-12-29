import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { findHeader, guessSetup, guessSource, normalizeDivisionCode, type Sheet } from "./columns.ts";
import { detectDecimal, normalizeUnit, readQuantity, readRate, type Cell } from "./numbers.ts";
import { FileProblem, readFile } from "./read-file.ts";
import { buildPreview, toItems, type BoqItem } from "./rows.ts";

const sheetOf = (rows: Cell[][]): Sheet => ({ name: "Test", firstLine: 1, rows });
const boq = (id: string | null, unit: string, quantity: number, rate = 10, description = "In the BOQ"): BoqItem => ({
  revit_element_id: id,
  division_code: null,
  description,
  unit,
  quantity,
  unit_rate: rate,
});
const preview = (sheet: Sheet, items: BoqItem[] = [], options: { role?: "PM" | "QS" | "Engineer"; addUp?: boolean } = {}) => {
  const setup = guessSetup(sheet, (id) => items.find((item) => item.revit_element_id === id)?.unit);
  return { setup, ...buildPreview(sheet, items, { ...setup, role: options.role ?? "QS", addUp: options.addUp ?? false }) };
};
const bookOf = (sheet: XLSX.WorkSheet) => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Walls");
  return book;
};
const sample = (name: string) => readFile(name, readFileSync(new URL(`../../../samples/${name}`, import.meta.url)));

test("quantities lose their unit and separators", () => {
  const cases: [Cell, number | null, string | null][] = [
    ["12.50 m²", 12.5, "m2"],
    ["1,234.56 m³", 1234.56, "m3"],
    ["1 234.5 m²", 1234.5, "m2"],
    ["1'234.5 SQM", 1234.5, "m2"],
    ["40 LM", 40, "m"],
    ["LM 40", 40, "m"],
    ["12500 mm", 12.5, "m"],
    ["250 cm", 2.5, "m"],
    ["1,234", 1234, null],
    ["1,234,567", 1234567, null],
    [".5 m", 0.5, "m"],
    ["-3 m²", -3, "m2"],
    ["(3.00)", -3, null],
    ["12 bags", 12, "bags"],
    ["120.", 120, null],
    [7, 7, null],
    [0.1 + 0.2, 0.3, null],
    ["0.00 m²", 0, "m2"],
  ];
  for (const [cell, quantity, unit] of cases) assert.deepEqual(readQuantity(cell, "."), { quantity, unit }, String(cell));
});

test("a cell that is not clearly one number is refused, never guessed", () => {
  for (const cell of ["", null, "<varies>", "12,5", "1,23,456", "2 x 4", "12' - 6\"", "W-12", "C30", "12 13", "#REF!", "1.2.3", true, NaN]) {
    assert.equal(readQuantity(cell, "."), null, String(cell));
  }
});

test("decimal commas are found from the column", () => {
  assert.equal(detectDecimal(["1.234,50 m²", "12,5 m²"]), ",");
  assert.equal(detectDecimal(["1,234.50 m²", "12.5 m²"]), ".");
  assert.equal(detectDecimal(["1,234", 12.5, null]), ".");
  assert.equal(detectDecimal(["1.234.567"]), ",");
  assert.deepEqual(readQuantity("1.234,50 m²", ","), { quantity: 1234.5, unit: "m2" });
  assert.deepEqual(readQuantity("1 234,5 m²", ","), { quantity: 1234.5, unit: "m2" });
});

test("rates lose their currency", () => {
  assert.equal(readRate("$1,200.00", "."), 1200);
  assert.equal(readRate("168 USD/m3", "."), 168);
  assert.equal(readRate("€ 19,50", ","), 19.5);
  assert.equal(readRate("included", "."), null);
  assert.equal(readRate("2 x 50", "."), null);
});

test("units get one spelling", () => {
  const cases = { "m²": "m2", "Sq.M": "m2", "m^3": "m3", CUM: "m3", "L.M.": "m", Nos: "no", EA: "no", Tons: "tonne", "Lump Sum": "ls", Sum: "ls", bags: "bags", "": "" };
  for (const [text, unit] of Object.entries(cases)) assert.equal(normalizeUnit(text), unit, text);
});

test("division codes get one spelling", () => {
  const cases: [Cell, string | null][] = [
    ["033000", "03 30 00"],
    [33000, "03 30 00"],
    ["03 30 00.10", "03 30 00.10"],
    ["03-30-00 Cast-in-Place Concrete", "03 30 00"],
    ["Division 3", "03"],
    ["Division 03 - Concrete", "03"],
    ["9 Finishes", "09"],
    [9, "09"],
    ["B2010", "B2010"],
    ["B2010 - Exterior Walls", "B2010"],
    ["Concrete", "Concrete"],
    ["", null],
  ];
  for (const [cell, code] of cases) assert.equal(normalizeDivisionCode(cell), code, String(cell));
});

test("the sample Revit schedule", () => {
  const [sheet] = sample("revit-schedule.csv");
  const items = [boq("W-BLK", "m2", 11800), boq("RF-MEM", "m2", 2150), boq("WN-01", "m2", 1460), boq("FN-PL", "m2", 26500), boq("FN-TL", "m2", 9850)];
  const { setup, rows, skipped, canAddUp } = preview(sheet, items);

  assert.equal(setup.header, 1, "the title above the headers is not the header");
  assert.deepEqual(setup.mapping, { revit_element_id: 0, description: 1, division_code: 2, unit: null, quantity: 4, unit_rate: null });
  assert.equal(guessSource(sheet.rows[1]), "Revit");
  assert.deepEqual(skipped.map((row) => row.line), [15], "the grand total is not an item");
  assert.deepEqual(rows[0].quantity, 12140.5);
  assert.equal(rows[0].unit, "m2");

  const problems = Object.fromEntries(rows.filter((row) => !row.ready).map((row) => [row.lines[0], row.problems]));
  assert.deepEqual(problems, {
    11: ["No description"],
    12: ["Quantity is zero"],
    13: ["Same element ID as row 14"],
    14: ["Same element ID as row 13"],
  });
  assert.equal(canAddUp, true);

  const added = preview(sheet, items, { addUp: true }).rows.find((row) => row.revit_element_id === "W-STN")!;
  assert.deepEqual([added.quantity, added.lines, added.ready], [925.5, [13, 14], true]);
});

test("the sample BOQ workbook", () => {
  const sheets = sample("boq.xlsx");
  assert.deepEqual(sheets.map((sheet) => sheet.name), ["Notes", "External works", "Lobby"]);
  const { setup, rows, skipped } = preview(sheets[1]);
  assert.deepEqual(setup.mapping, { revit_element_id: 0, division_code: 1, description: 2, unit: 3, quantity: 4, unit_rate: 5 });
  assert.equal(guessSource(sheets[1].rows[setup.header]), "Excel");
  assert.deepEqual(skipped.map((row) => row.text), ["PAVING", "PLANTING AND WALLS", "Total, 95830"]);
  assert.deepEqual(toItems(rows)[1], {
    revit_element_id: "EX-102", division_code: "32 16 00", description: "Concrete kerbs, 15 x 30 cm", unit: "m", quantity: 640, unit_rate: 14.5,
  });
  assert.deepEqual(preview(sheets[2]).rows.map((row) => row.division_code), ["09", "12", "26"]);
});

test("the quantity column follows the unit the BOQ already uses", () => {
  const rows = [["Type Mark", "Family and Type", "Count", "Area", "Volume"], ["S1", "Slab", "4", "100 m²", "25 m³"], ["S2", "Slab", "2", "50 m²", "12 m³"]];
  assert.equal(preview(sheetOf(rows)).setup.mapping.quantity, 3, "Area when nothing is known");
  assert.equal(preview(sheetOf(rows), [boq("S1", "m3", 20)]).setup.mapping.quantity, 4);
  assert.equal(preview(sheetOf(rows), [boq("S1", "no", 3)]).setup.mapping.quantity, 2);
});

test("a quantity in another unit than the BOQ is stopped", () => {
  const sheet = sheetOf([["Type Mark", "Description", "Unit", "Qty"], ["S1", "Slab", "m2", 100], ["S2", "Slab", "m2", "10 m³"], ["S3", "Slab", "sq.m", 5]]);
  const { rows } = preview(sheet, [boq("S1", "m3", 20), boq("S3", "m²", 4)]);
  assert.deepEqual(rows.map((row) => row.problems), [["The BOQ has this item in m3, the file in m2"], ["The unit is m2, but the quantity is in m3"], []]);
});

test("rows without an element ID", () => {
  const rows = [["Item No", "Description", "Unit", "Qty"], ["1", "Fence", "m", 30], ["2", "Gate", "no", 2]];
  const { setup, rows: read } = preview(sheetOf(rows), [boq(null, "m", 25, 10, "FENCE")]);
  assert.equal(setup.mapping.revit_element_id, null, "1, 2, 3 is not an ID: the next file has the same numbers");
  assert.deepEqual(read.map((row) => row.ready), [false, true], "one that is already in the BOQ would count twice");

  const mixed = sheetOf([["Type Mark", "Description", "Area"], ["W1", "Wall", "5 m²"], ["", "Basic Wall: 1", "5 m²"]]);
  assert.deepEqual(preview(mixed).rows.map((row) => row.problems), [[], ["No element ID"]], "a subtotal of Revit looks like this");
});

test("an existing item can do without a description, a new one cannot", () => {
  const sheet = sheetOf([["Type Mark", "Family and Type", "Area"], ["W1", "", "5 m²"], ["W2", "", "5 m²"], ["W3", "Wall", "5 m²"]]);
  assert.deepEqual(preview(sheet, [boq("W1", "m2", 4)]).rows.map((row) => [row.ready, row.problems.length]), [[true, 1], [false, 1], [true, 0]]);
});

test("repeated IDs are added up only when they are the same item", () => {
  const head = ["Mark", "Description", "Unit", "Qty"];
  const sum = (...rows: Cell[][]) => preview(sheetOf([head, ...rows]), [], { addUp: true }).rows.map((row) => [row.quantity, row.ready]);
  assert.deepEqual(sum(["A", "x", "m2", 0.1], ["A", "x", "m2", 0.2]), [[0.3, true]]);
  assert.deepEqual(sum(["A", "x", "m2", 1], ["A", "y", "m2", 2]), [[1, false], [2, false]]);
  assert.deepEqual(sum(["A", "x", "m2", 1], ["A", "x", "m3", 2]), [[1, false], [2, false]]);
  assert.deepEqual(sum(["A", "x", "m2", 1], ["A", "x", "m2", "?"]), [[1, false], [null, false]]);
  assert.deepEqual(sum(["A", "x", "m2", 1], ["A", "x", "m2", 0]), [[1, true]]);
});

test("an Engineer's import never carries a rate", () => {
  const sheet = sheetOf([["Item Code", "Description", "Unit", "Qty", "Rate"], ["A", "x", "m2", 1, 50], ["B", "y", "m2", 1, "incl."]]);
  assert.deepEqual(toItems(preview(sheet, [], { role: "Engineer" }).rows).map((item) => item.unit_rate), [null, null]);
  assert.deepEqual(toItems(preview(sheet).rows).map((item) => item.unit_rate), [50], "and an unreadable rate stops the row for a QS");
});

test("headers under a title, with units and extra words", () => {
  assert.equal(findHeader([["Project", "Olive Court"], ["Date", "1 Dec"], [], ["Code", "Item Description", "U/M", "Net Qty (m²)", "Unit Rate (USD)"]]), 3);
  const { setup, rows } = preview(sheetOf([["Item Description", "Net Qty (m²)", "Unit Rate (USD)"], ["Tiles", 5, 30]]));
  assert.deepEqual(setup.mapping, { revit_element_id: null, division_code: null, description: 0, unit: null, quantity: 1, unit_rate: 2 });
  assert.equal(rows[0].unit, "m2");
});

test("a length column in mm", () => {
  const { rows } = preview(sheetOf([["Type Mark", "Family and Type", "Length (mm)"], ["P1", "Pipe", 12500]]));
  assert.deepEqual([rows[0].quantity, rows[0].unit], [12.5, "m"]);
});

test("text files in every alphabet Revit and Excel use", () => {
  const text = 'Type Mark\tFamily and Type\tArea\r\nW1\tMur extérieur\t12.50 m²\r\n';
  const utf16 = new Uint8Array(Buffer.from(`\ufeff${text}`, "utf16le"));
  const files: [string, Uint8Array][] = [
    ["revit.txt", utf16],
    ["utf8.csv", Buffer.from(text)],
    ["utf8-bom.csv", Buffer.from(`\ufeff${text}`)],
    ["windows.csv", Buffer.from(text, "latin1")],
    ["semicolon.csv", Buffer.from(text.replaceAll("\t", ";"))],
    ["comma.csv", Buffer.from(text.replaceAll("\t", ","))],
  ];
  for (const [name, bytes] of files) {
    const [sheet] = readFile(name, new Uint8Array(bytes));
    assert.deepEqual(sheet.rows, [["Type Mark", "Family and Type", "Area"], ["W1", "Mur extérieur", "12.50 m²"]], name);
  }
});

test("old .xls files, and a table that does not start in A1", () => {
  const sheet = XLSX.utils.sheet_add_aoa({}, [["Type Mark", "Description", "Area"], ["W1", "Wall", "5 m²"], ["W2", "", 0]], { origin: "C5" });
  sheet["!ref"] = "A1:XFD1048576"; // what a sheet formatted to the bottom claims
  const book = bookOf(sheet);
  for (const bookType of ["xls", "xlsx"] as const) {
    if (bookType === "xls") sheet["!ref"] = "C5:E7";
    const [read] = readFile(`walls.${bookType}`, new Uint8Array(XLSX.write(book, { type: "buffer", bookType })));
    assert.equal(read.firstLine, 5, bookType);
    assert.deepEqual(preview(read).rows.map((row) => row.lines[0]), [6, 7], bookType);
  }
});

test("files that cannot be used say why", () => {
  assert.throws(() => readFile("empty.csv", new Uint8Array()), FileProblem);
  assert.throws(() => readFile("broken.xlsx", new Uint8Array(Buffer.from("PK\u0003\u0004 not a workbook"))), FileProblem);
  assert.throws(() => readFile("empty.xlsx", new Uint8Array(XLSX.write(bookOf(XLSX.utils.aoa_to_sheet([])), { type: "buffer" }))), FileProblem);
});
