"use client";

import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { Button, Modal, SelectField } from "./ui";

export function useCategoryOptions() {
  const cats = useStore((s) => s.data.life_categories);
  return useMemo(() => {
    const tops = cats.filter((c) => !c.parent_id).sort((a, b) => a.sort_order - b.sort_order);
    const out: { value: string; label: string }[] = [];
    for (const t of tops) {
      out.push({ value: t.id, label: t.name });
      for (const c of cats.filter((x) => x.parent_id === t.id).sort((a, b) => a.sort_order - b.sort_order)) out.push({ value: c.id, label: `  ${t.name} · ${c.name}` });
    }
    return out;
  }, [cats]);
}

export function QuickWishModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const insert = useStore((s) => s.insert);
  const count = useStore((s) => s.data.wishlist_items.length);
  const options = useCategoryOptions();
  const [title, setTitle] = useState("");
  const [cat, setCat] = useState("");
  useEffect(() => {
    if (open) { setTitle(""); setCat(options[0]?.value ?? ""); }
  }, [open, options]);
  function save() {
    if (!title.trim()) return;
    if (insert("wishlist_items", { title: title.trim(), category_id: cat || null, sort_order: count })) {
      useStore.getState().toast("Added to your wishlist.", "success");
      onClose();
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Add to your wishlist" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Add dream</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-4">
        <div>
          <label htmlFor="qw" className="mb-1.5 block text-sm font-medium">What do you hope for?</label>
          <input id="qw" className="field" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dream first — no limits." />
        </div>
        <SelectField label="Area of life" value={cat} onChange={setCat} options={options} />
      </form>
    </Modal>
  );
}
