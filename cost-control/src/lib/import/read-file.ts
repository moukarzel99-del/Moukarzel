// Opens .xlsx, .xls, .csv and Revit's own .txt export. Runs in a worker (read-file.worker.ts).

import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { Sheet } from "./columns.ts";
import type { Cell } from "./numbers.ts";

/** An error whose message is written for the person importing */
export class FileProblem extends Error {}

export function readFile(name: string, bytes: Uint8Array): Sheet[] {
  const sheets = /\.(csv|txt)$/i.test(name) ? [readText(name, bytes)] : readWorkbook(bytes);
  const used = sheets.filter((sheet) => sheet.rows.length > 0);
  if (used.length === 0) throw new FileProblem("This file is empty.");
  return used;
}

function readText(name: string, bytes: Uint8Array): Sheet {
  const { data } = Papa.parse<string[]>(decode(bytes), { delimitersToGuess: [",", ";", "\t", "|"] });
  while (data.length > 0 && data[data.length - 1].every((cell) => !cell.trim())) data.pop();
  return { name, firstLine: 1, rows: data };
}

/** Revit writes UTF-16, Excel UTF-8 or the Windows alphabet. A wrong guess would spoil "m²". */
function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function readWorkbook(bytes: Uint8Array): Sheet[] {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(bytes, { type: "array", cellFormula: false, cellHTML: false, cellText: false });
  } catch (error) {
    if (/password-protected/i.test(String(error))) {
      throw new FileProblem("This file has a password. Remove it in Excel, save the file and try again.");
    }
    throw new FileProblem("This file could not be read. Open it in Excel, save it as .xlsx and try again.");
  }

  return workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    // The size a sheet claims can be a million empty rows, so measure the cells that hold something
    const range = { s: { r: Infinity, c: 0 }, e: { r: -1, c: 0 } };
    for (const address of Object.keys(sheet)) {
      if (address.startsWith("!")) continue;
      const value = sheet[address].v;
      if (value === undefined || value === "") continue;
      const { r, c } = XLSX.utils.decode_cell(address);
      range.s.r = Math.min(range.s.r, r);
      range.e = { r: Math.max(range.e.r, r), c: Math.max(range.e.c, c) };
    }
    if (range.e.r < 0) return { name, firstLine: 1, rows: [] };
    const rows = XLSX.utils.sheet_to_json<Cell[]>(sheet, { header: 1, raw: true, defval: null, blankrows: true, range });
    return { name, firstLine: range.s.r + 1, rows };
  });
}
