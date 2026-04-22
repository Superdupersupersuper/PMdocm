"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { saveJournalEntry } from "./actions";

type Json = Record<string, unknown>;

type Props = {
  date: string;
  section: "morning" | "evening";
  initialDoc: Json | null;
  placeholder: string;
};

// Debounced autosave: persists to Postgres 1.5s after the last keystroke.
// Also force-saves on blur so switching tabs always flushes.
const DEBOUNCE_MS = 1500;

export function JournalEditor({ date, section, initialDoc, placeholder }: Props) {
  const [status, setStatus] = useState<
    "idle" | "typing" | "saving" | "saved" | "error"
  >("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestDoc = useRef<Json | null>(initialDoc);

  const flush = useCallback(async () => {
    if (!latestDoc.current) return;
    setStatus("saving");
    try {
      await saveJournalEntry({
        date,
        section,
        doc: latestDoc.current,
      });
      setStatus("saved");
    } catch (err) {
      console.error("[journal] save failed", err);
      setStatus("error");
    }
  }, [date, section]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: initialDoc ?? undefined,
    // StrictMode double-renders caused hydration mismatches without this flag.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "prose prose-sm prose-zinc dark:prose-invert max-w-none focus:outline-none min-h-[200px] px-4 py-3",
      },
    },
    onUpdate: ({ editor }) => {
      latestDoc.current = editor.getJSON() as Json;
      setStatus("typing");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        void flush();
      }, DEBOUNCE_MS);
    },
    onBlur: () => {
      if (timer.current) clearTimeout(timer.current);
      void flush();
    },
  });

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2 dark:border-zinc-800">
        <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          {section === "morning" ? "Morning plan" : "Evening reflection"}
        </p>
        <StatusPill status={status} />
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const label =
    status === "typing"
      ? "typing…"
      : status === "saving"
        ? "saving…"
        : status === "saved"
          ? "saved"
          : status === "error"
            ? "save failed"
            : "";
  if (!label) return null;
  const color =
    status === "error"
      ? "text-red-600 dark:text-red-400"
      : "text-zinc-500";
  return <span className={`text-xs ${color}`}>{label}</span>;
}
