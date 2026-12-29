// Reads the file away from the page: a large workbook does not freeze it, and a damaged
// or hostile one cannot reach it.

import { FileProblem, readFile } from "./read-file.ts";
import type { Sheet } from "./columns.ts";

export type WorkerAnswer = { sheets: Sheet[] } | { problem: string };

self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  let answer: WorkerAnswer;
  try {
    answer = { sheets: readFile(file.name, new Uint8Array(await file.arrayBuffer())) };
  } catch (error) {
    if (!(error instanceof FileProblem)) console.error(error);
    answer = { problem: error instanceof FileProblem ? error.message : "This file could not be read." };
  }
  self.postMessage(answer);
};
