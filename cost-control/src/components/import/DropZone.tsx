"use client";

import { useState, type ReactNode } from "react";

type Props = { accept: string[]; onFile: (file: File) => void };

/** The box for a dropped file. The drop itself is caught anywhere on the page (DropAnywhere). */
export function DropZone({ accept, reading, onFile }: Props & { reading: string | null }) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragEnter={() => setOver(true)}
      onDragOver={() => setOver(true)}
      onDragLeave={() => setOver(false)}
      onDrop={() => setOver(false)}
      className={`grid min-h-72 place-content-center justify-items-center gap-4 border-2 border-dashed p-8 text-center ${
        over ? "border-brand bg-tint" : "border-line-strong bg-surface"
      }`}
    >
      {reading ? (
        <p role="status" className="font-medium break-all">
          Reading {reading}…
        </p>
      ) : (
        <>
          <p className="text-xl font-medium">Drop a file here</p>
          <FileButton accept={accept} onFile={onFile}>
            Choose a file
          </FileButton>
          <p className="max-w-md text-muted">
            Excel (.xlsx, .xls) or CSV. The .txt file that Revit exports from a schedule works too.
          </p>
        </>
      )}
    </div>
  );
}

export function FileButton({ accept, disabled, onFile, children }: Props & { disabled?: boolean; children: ReactNode }) {
  return (
    <label className="inline-flex h-11 cursor-pointer items-center border border-line-strong bg-surface px-5 font-medium hover:bg-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand has-disabled:cursor-not-allowed has-disabled:opacity-60">
      {children}
      <input
        type="file"
        accept={accept.join(",")}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // so that the same file can be chosen again after a correction
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
