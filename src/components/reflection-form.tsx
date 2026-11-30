"use client";

import { useMemo } from "react";
import { useStore } from "@/lib/store";
import type { ReflectionKind } from "@/lib/types";
import { AutoField } from "./ui";

/**
 * A set of reflection prompts bound to one reflection row (kind + period). The row is created on the first answer,
 * and every answer autosaves.
 */
export function ReflectionForm({ kind, periodKey, prompts, goalId, rows = 3 }: { kind: ReflectionKind; periodKey: string; prompts: { key: string; label: string }[]; goalId?: string | null; rows?: number }) {
  const reflections = useStore((s) => s.data.reflections);
  const row = useMemo(() => reflections.find((r) => r.kind === kind && r.period_key === periodKey), [reflections, kind, periodKey]);

  function save(key: string, value: string) {
    const st = useStore.getState();
    const current = st.data.reflections.find((r) => r.kind === kind && r.period_key === periodKey);
    if (current) st.patch("reflections", current.id, { answers: { ...current.answers, [key]: value } });
    else if (value.trim()) st.insert("reflections", { kind, period_key: periodKey, goal_id: goalId ?? null, answers: { [key]: value } });
  }

  return (
    <div className="space-y-3">
      {prompts.map((p) => (
        <AutoField key={`${periodKey}-${p.key}`} multiline rows={rows} label={p.label} value={row?.answers?.[p.key] ?? ""} onSave={(v) => save(p.key, v)} />
      ))}
    </div>
  );
}
