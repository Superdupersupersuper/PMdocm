"use client";

import { useActionState } from "react";
import { addWalletAction, type ActionResult } from "./actions";

export function AddWalletForm() {
  const [state, formAction, pending] = useActionState<
    ActionResult | null,
    FormData
  >(addWalletAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-3 sm:flex-row">
      <input
        name="address"
        required
        placeholder="0x…"
        autoComplete="off"
        spellCheck={false}
        className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
      />
      <input
        name="label"
        placeholder="Label (optional)"
        maxLength={80}
        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 sm:w-48"
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-950 px-4 text-sm font-medium text-zinc-50 transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
      >
        {pending ? "Adding…" : "Add wallet"}
      </button>
      {state && !state.ok && (
        <p className="mt-1 basis-full text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      {state && state.ok && state.message && (
        <p className="mt-1 basis-full text-sm text-emerald-600 dark:text-emerald-400">
          {state.message}
        </p>
      )}
    </form>
  );
}
