"use client";

import { X } from "lucide-react";
import { useStore } from "@/lib/store";
import { cx } from "./ui";

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            "pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-card",
            t.kind === "error" ? "border-danger/40 bg-surface text-danger" : t.kind === "success" ? "border-sage/40 bg-surface text-ink" : "border-line bg-surface text-ink",
          )}
        >
          <span className="flex-1">{t.message}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => dismiss(t.id)} className="text-muted hover:text-ink"><X size={16} /></button>
        </div>
      ))}
    </div>
  );
}
