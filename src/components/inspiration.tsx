"use client";

import { slotInspiration, type InspirationItem, type InspirationSlot } from "@/content/journeys";
import { useJourney } from "@/lib/hooks";
import { cx } from "./ui";

/** A quote framed like the planner's scripture box. Scripture shows its reference; original statements show none. */
export function InspirationQuote({ item, className, label }: { item: InspirationItem | null | undefined; className?: string; label?: string }) {
  const j = useJourney();
  if (!item?.text) return null;
  return (
    <figure className={cx("rounded-md border border-tan bg-tan-soft px-5 py-3 text-center", className)}>
      {label && <figcaption className="eyebrow mb-1">{label}</figcaption>}
      <blockquote className="text-[1.02rem] leading-snug text-ink">“{item.text}”</blockquote>
      {item.source && <p className="mt-1 text-xs font-bold text-tan-ink">{item.source}{j.terms.showReference ? " · KJV" : ""}</p>}
    </figure>
  );
}

/** The fixed quote for a page, chosen by the active journey. */
export function PageInspiration({ slot, className }: { slot: InspirationSlot; className?: string }) {
  const j = useJourney();
  return <InspirationQuote item={slotInspiration(j, slot)} className={className} />;
}

/**
 * Pick from the journey's inspiration list or write your own. Stored in the existing scripture_ref / scripture_text
 * columns (ref is null for statements), so nothing changes when the user switches journeys.
 */
export function InspirationPicker({ label, text, source, onChange, suggested }: {
  label: string;
  text: string | null;
  source: string | null;
  onChange: (v: { text: string | null; source: string | null }) => void;
  suggested?: InspirationItem;
}) {
  const j = useJourney();
  const index = j.inspiration.findIndex((i) => i.text === text);
  const value = index >= 0 ? String(index) : text ? "custom" : "";
  const name = (i: InspirationItem) => (i.source ? `${i.source} — ${i.text.slice(0, 44)}…` : i.text.length > 60 ? `${i.text.slice(0, 58)}…` : i.text);
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium" htmlFor={`insp-${label}`}>{label}</label>
      <select id={`insp-${label}`} className="field" value={value} onChange={(e) => {
        const v = e.target.value;
        if (v === "") onChange({ text: null, source: null });
        else if (v !== "custom") { const i = j.inspiration[Number(v)]; onChange({ text: i.text, source: i.source }); }
      }}>
        <option value="">{suggested ? `Suggested: ${name(suggested)}` : "Choose one…"}</option>
        {value === "custom" && <option value="custom">Your own: {(text ?? "").slice(0, 50)}</option>}
        {j.inspiration.map((i, n) => <option key={n} value={n}>{name(i)}</option>)}
      </select>
      <details className="text-sm">
        <summary className="cursor-pointer text-gold-ink">Write your own</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-[9rem_1fr]">
          <input aria-label="Reference (optional)" className="field" placeholder={j.terms.showReference ? "Reference" : "Source (optional)"} defaultValue={source ?? ""} onBlur={(e) => onChange({ text, source: e.target.value.trim() || null })} />
          <input aria-label="Text" className="field" placeholder="Text" defaultValue={text ?? ""} onBlur={(e) => onChange({ text: e.target.value.trim() || null, source })} />
        </div>
      </details>
    </div>
  );
}
