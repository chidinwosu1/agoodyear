"use client";

import { InspirationQuote, PageInspiration } from "@/components/inspiration";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowRightCircle, ImagePlus, Lightbulb, Pencil, Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { useJourney } from "@/lib/hooks";
import { convertWishlistToGoal, deleteCategory } from "@/lib/actions";
import { suggestThemes } from "@/lib/planning";
import { BRAINSTORM_PROMPTS } from "@/content/planner";
import type { LifeCategory, WishlistItem } from "@/lib/types";
import { SortableList } from "@/components/sortable";
import { useCategoryOptions } from "@/components/quick-wish";
import { Badge, Button, Card, cx, EmptyState, IconButton, Modal, PageHeader, ScriptureQuote, SelectField, Tabs } from "@/components/ui";

export default function WishlistPage() {
  const cats = useStore((s) => s.data.life_categories);
  const items = useStore((s) => s.data.wishlist_items);
  const journey = useJourney();
  const promptsFor = (area: string) => journey.brainstorm?.[area] ?? BRAINSTORM_PROMPTS[area] ?? BRAINSTORM_PROMPTS.Spiritual;
  const tops = useMemo(() => cats.filter((c) => !c.parent_id).sort((a, b) => a.sort_order - b.sort_order), [cats]);
  const [tab, setTab] = useState<string>(() => tops[0]?.id ?? "");
  const [editing, setEditing] = useState<WishlistItem | null>(null);
  const [catModal, setCatModal] = useState<{ parent: string | null } | null>(null);
  const top = tops.find((t) => t.id === tab) ?? tops[0];
  const subs = useMemo(() => (top ? cats.filter((c) => c.parent_id === top.id).sort((a, b) => a.sort_order - b.sort_order) : []), [cats, top]);
  const converted = items.filter((i) => i.converted_goal_id).length;
  const themeIdeas = useMemo(() => suggestThemes(items, []).slice(0, 4), [items]);
  const catIds = useMemo(() => new Set(cats.map((c) => c.id)), [cats]);
  const uncategorized = useMemo(() => items.filter((w) => !w.category_id || !catIds.has(w.category_id)), [items, catIds]);

  return (
    <div>
      <PageHeader
        eyebrow="Dream"
        title="My Wishlist"
        subtitle="Capture everything you hope for this year — without ranking, editing, or limiting yourself. Dream first; you can decide what to prioritize later."
        actions={<><Badge tone="gold">{items.length} dreams</Badge><Badge tone="sage">{converted} became goals</Badge></>}
      />

      <Tabs label="Life areas" value={top?.id ?? ""} onChange={setTab} tabs={[...tops.map((t) => ({ value: t.id, label: t.name }))]} />

      {top && (
        <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
          <div className="space-y-5">
            <div>
              <h2 className="display text-3xl">The Wishlist / {top.name}</h2>
              {top.description && <p className="text-muted">{top.description}</p>}
            </div>
            {uncategorized.length > 0 && (
              <Card className="!p-4 border-gold/40">
                <h3 className="mb-2 text-sm font-semibold text-muted">Uncategorized</h3>
                <ul className="divide-y divide-line/70">
                  {uncategorized.map((w) => (
                    <li key={w.id} className="flex items-center gap-2 py-1.5">
                      <button type="button" onClick={() => setEditing(w)} className="flex-1 text-left hover:text-gold-ink">{w.title}</button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(w)}>Choose category</Button>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <CategorySection category={top} label={`General ${top.name.toLowerCase()} dreams`} onEdit={setEditing} prompts={promptsFor(top.name)} />
            {subs.map((c) => <CategorySection key={c.id} category={c} label={c.name} onEdit={setEditing} />)}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setCatModal({ parent: top.id })}><Plus size={14} /> Add a category to {top.name}</Button>
              <Button size="sm" variant="ghost" onClick={() => setCatModal({ parent: null })}><Plus size={14} /> New life area</Button>
            </div>
          </div>
          <aside className="space-y-4">
            <Card className="bg-blush-soft/40">
              <p className="eyebrow mb-2 flex items-center gap-1.5"><Lightbulb size={14} /> Need a spark?</p>
              <ul className="space-y-2 text-sm">
                {promptsFor(top.name).map((p) => <li key={p}>• {p}</li>)}
              </ul>
            </Card>
            {themeIdeas.length > 0 && (
              <Card>
                <p className="eyebrow mb-2">Themes we notice</p>
                <ul className="space-y-1.5 text-sm">
                  {themeIdeas.map((t) => <li key={t.name}><span className="font-medium">{t.name}</span> <span className="text-muted">· {t.matches.length} {t.matches.length === 1 ? "dream" : "dreams"}</span></li>)}
                </ul>
                <Link href="/goals/themes" className="mt-3 inline-block text-sm text-gold-ink hover:underline">Organize into themes →</Link>
              </Card>
            )}
            <PageInspiration slot="wishlist" />
            <p className="text-center text-sm text-muted">Ready to choose? <Link href="/goals/focus" className="text-gold-ink underline">Choose your focus</Link></p>
          </aside>
        </div>
      )}

      <EditWishModal item={editing} onClose={() => setEditing(null)} />
      <CategoryModal state={catModal} onClose={() => setCatModal(null)} onCreated={(c) => !c.parent_id && setTab(c.id)} />
    </div>
  );
}

function CategorySection({ category, label, onEdit, prompts }: { category: LifeCategory; label: string; onEdit: (w: WishlistItem) => void; prompts?: string[] }) {
  const all = useStore((s) => s.data.wishlist_items);
  const { insert, patch } = useStore.getState();
  const items = useMemo(() => all.filter((w) => w.category_id === category.id).sort((a, b) => a.sort_order - b.sort_order), [all, category.id]);
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const placeholder = prompts?.length ? prompts[items.length % prompts.length] : `Add a ${category.name.toLowerCase()} dream…`;

  function add(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    const max = Math.max(-1, ...all.map((w) => w.sort_order));
    if (insert("wishlist_items", { title: t, category_id: category.id, sort_order: max + 1 })) setText("");
    inputRef.current?.focus();
  }

  return (
    <Card as="section" aria-label={label} className="!p-4 sm:!p-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-muted">{label}</h3>
        {category.is_custom && (
          <IconButton label={`Delete category ${category.name}`} onClick={() => { if (confirm(`Delete "${category.name}"? Dreams in it will be kept and moved to "Uncategorized".`)) deleteCategory(category.id); }}><Trash2 size={14} /></IconButton>
        )}
      </div>
      {items.length > 0 && (
        <ul className="mb-2 divide-y divide-line/70">
          <SortableList
            label={`${label} dreams`}
            items={items}
            onReorder={(ids) => ids.forEach((id, i) => { const w = items.find((x) => x.id === id)!; if (w.sort_order !== i) patch("wishlist_items", id, { sort_order: i }); })}
            render={(w, handle) => (
              <div className="flex items-center gap-2 py-1.5">
                {handle}
                {w.image_url && <img src={w.image_url} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => onEdit(w)} className="block w-full text-left leading-snug hover:text-gold-ink">{w.title}</button>
                  {w.notes && <p className="truncate text-xs text-muted">{w.notes}</p>}
                </div>
                {w.converted_goal_id ? (
                  <Link href={`/goals/${w.converted_goal_id}`} className="shrink-0"><Badge tone="sage">Goal ✓</Badge></Link>
                ) : (
                  <Button size="sm" variant="ghost" className="shrink-0 !px-2 text-gold-ink" onClick={() => convertWishlistToGoal(w.id)} aria-label={`Make "${w.title}" a goal`}>
                    <ArrowRightCircle size={16} /> <span className="hidden sm:inline">Make it a goal</span>
                  </Button>
                )}
                <IconButton label={`Edit ${w.title}`} onClick={() => onEdit(w)}><Pencil size={14} /></IconButton>
              </div>
            )}
          />
        </ul>
      )}
      <form onSubmit={add} className="flex gap-2">
        <input ref={inputRef} aria-label={`Add to ${label}`} className="field !rounded-full !py-2" placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" variant="soft" size="sm" aria-label={`Add to ${label}`}><Plus size={16} /></Button>
      </form>
    </Card>
  );
}

async function fileToDataUrl(file: File, max = 900): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

function EditWishModal({ item, onClose }: { item: WishlistItem | null; onClose: () => void }) {
  const { patch, remove } = useStore.getState();
  const options = useCategoryOptions();
  const [draft, setDraft] = useState<WishlistItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (item && draft?.id !== item.id) { setDraft(item); setError(null); }
  if (!item || !draft) return <Modal open={false} onClose={onClose} title="">{null}</Modal>;

  function save() {
    if (!draft!.title.trim()) return setError("Write a few words about your dream.");
    if (patch("wishlist_items", draft!.id, { title: draft!.title.trim(), notes: draft!.notes || null, category_id: draft!.category_id, image_url: draft!.image_url || null })) onClose();
  }

  return (
    <Modal open={!!item} onClose={onClose} title="Edit dream"
      footer={<>
        <Button variant="danger" className="mr-auto" onClick={() => { if (confirm("Delete this dream? This can't be undone.")) { remove("wishlist_items", item.id); onClose(); } }}><Trash2 size={14} /> Delete</Button>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={save}>Save</Button>
      </>}>
      <div className="space-y-4">
        <div>
          <label htmlFor="w-title" className="mb-1.5 block text-sm font-medium">Dream</label>
          <input id="w-title" className="field" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </div>
        <SelectField label="Move to category" value={draft.category_id ?? ""} onChange={(v) => setDraft({ ...draft, category_id: v || null })} options={[{ value: "", label: "Uncategorized" }, ...options]} />
        <div>
          <label htmlFor="w-notes" className="mb-1.5 block text-sm font-medium">Notes</label>
          <textarea id="w-notes" className="field" value={draft.notes ?? ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Why it matters, details, ideas…" />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium">Inspiration image</p>
          {draft.image_url && <img src={draft.image_url} alt="Inspiration for this dream" className="mb-2 max-h-48 rounded-2xl object-cover" />}
          <div className="flex flex-wrap items-center gap-2">
            <label className={cx("inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm hover:border-gold")}>
              <ImagePlus size={16} /> Upload
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setDraft({ ...draft, image_url: await fileToDataUrl(f) }); }} />
            </label>
            <input aria-label="Or paste an image link (https://)" className="field max-w-xs !py-2" placeholder="or paste an https:// link" value={draft.image_url?.startsWith("data:") ? "" : draft.image_url ?? ""} onChange={(e) => setDraft({ ...draft, image_url: e.target.value })} />
            {draft.image_url && <Button size="sm" variant="ghost" onClick={() => setDraft({ ...draft, image_url: null })}>Remove</Button>}
          </div>
        </div>
        {draft.converted_goal_id ? (
          <p className="text-sm text-muted">This dream is already a goal. <Link href={`/goals/${draft.converted_goal_id}`} className="text-gold-ink underline">Open the goal</Link></p>
        ) : (
          <Button variant="soft" onClick={() => { save(); const g = convertWishlistToGoal(draft.id); if (g) onClose(); }}><ArrowRightCircle size={16} /> Make it a goal</Button>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </Modal>
  );
}

function CategoryModal({ state, onClose, onCreated }: { state: { parent: string | null } | null; onClose: () => void; onCreated: (c: LifeCategory) => void }) {
  const insert = useStore((s) => s.insert);
  const cats = useStore((s) => s.data.life_categories);
  const [name, setName] = useState("");
  function save() {
    const c = insert("life_categories", { name: name.trim(), parent_id: state?.parent ?? null, is_custom: true, sort_order: cats.length });
    if (c) { setName(""); onCreated(c); onClose(); }
  }
  return (
    <Modal open={!!state} onClose={onClose} title={state?.parent ? "New category" : "New life area"} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Create</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <label htmlFor="cat-name" className="mb-1.5 block text-sm font-medium">Name</label>
        <input id="cat-name" autoFocus className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder={state?.parent ? "e.g. Creativity" : "e.g. Ministry"} />
      </form>
    </Modal>
  );
}

