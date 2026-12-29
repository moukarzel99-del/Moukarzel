export const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

/** Money and quantities, with the decimals they have */
export const figure = (value: number, minimumFractionDigits = 0) =>
  value.toLocaleString("en", { minimumFractionDigits, maximumFractionDigits: 3 });

/** 0 -> A, 27 -> AB, the way Excel names columns */
export const columnLetter = (column: number): string =>
  (column >= 26 ? columnLetter(Math.floor(column / 26) - 1) : "") + String.fromCharCode(65 + (column % 26));
