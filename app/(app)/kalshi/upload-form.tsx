"use client";

import { useActionState, useRef } from "react";
import { uploadKalshiCsvAction, type UploadResult } from "./actions";

export function UploadForm() {
  const [state, formAction, pending] = useActionState<
    UploadResult | null,
    FormData
  >(uploadKalshiCsvAction, null);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 p-8 text-center transition hover:border-zinc-400 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-zinc-600 dark:hover:bg-zinc-900">
        <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
          Choose Kalshi CSV…
        </span>
        <span className="text-xs text-zinc-500">
          &ldquo;Your Activity&rdquo; export. Max 10 MB. Re-uploading the same
          file is a no-op; re-uploading a newer superset is safe (dedupe by
          fill_id).
        </span>
        <input
          ref={inputRef}
          type="file"
          name="file"
          accept=".csv,text/csv"
          required
          className="sr-only"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-950 px-4 text-sm font-medium text-zinc-50 transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
      >
        {pending ? "Parsing & saving…" : "Upload"}
      </button>
      {state && !state.ok && (
        <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}
      {state && state.ok && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
          <p className="font-medium">{state.filename} processed.</p>
          <p className="mt-1">
            {state.rowsInserted} new · {state.rowsDeduped} duplicates skipped
            · {state.rowsSkipped} unparseable
          </p>
          {state.rowsSkipped > 0 && (
            <p className="mt-1 text-xs">
              Reasons: {state.skippedReasons.join("; ")}
            </p>
          )}
          {state.rowsInserted === 0 && state.rowsSkipped > 0 && (
            <p className="mt-2 text-xs">
              Detected headers: {state.detectedHeaders.join(", ")}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
