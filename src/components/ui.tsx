"use client";

import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useStore } from "@/lib/store";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

// ───────────── Buttons ─────────────

type Variant = "primary" | "secondary" | "ghost" | "danger" | "soft";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-bg hover:opacity-90",
  secondary: "bg-surface text-ink border border-line hover:border-gold",
  ghost: "text-ink hover:bg-surface-2",
  danger: "bg-surface text-danger border border-line hover:border-danger",
  soft: "bg-gold-soft text-gold-ink hover:brightness-95",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }>(
  function Button({ variant = "secondary", size = "md", className, type = "button", ...props }, ref) {
    return (
      <button
        ref={ref}
        type={type}
        className={cx(
          "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed",
          size === "sm" ? "px-3 py-1.5 text-sm min-h-9" : "px-4 py-2 text-[0.95rem] min-h-11",
          variants[variant],
          className,
        )}
        {...props}
      />
    );
  },
);

export function LinkButton({ href, variant = "secondary", size = "md", className, children }: { href: string; variant?: Variant; size?: "sm" | "md"; className?: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition",
        size === "sm" ? "px-3 py-1.5 text-sm min-h-9" : "px-4 py-2 min-h-11",
        variants[variant],
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function IconButton({ label, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink transition", className)} {...props}>
      {children}
    </button>
  );
}

// ───────────── Layout primitives ─────────────

export function Card({ className, children, as: As = "section", ...rest }: { className?: string; children: ReactNode; as?: "section" | "div" | "article" | "li" } & Record<string, unknown>) {
  return (
    <As className={cx("rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6", className)} {...rest}>
      {children}
    </As>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  const year = useStore((s) => s.plan?.year);
  const section = eyebrow && !/^the good year/i.test(eyebrow) ? eyebrow.replace(/\s*·\s*\d{4}$/, "") : null;
  return (
    <header className="relative mb-6 flex flex-col gap-4 border-b-2 border-rule pb-5 sm:flex-row sm:items-end sm:justify-between">
      <span aria-hidden className="absolute -top-1 right-0 hidden items-center gap-1.5 sm:flex">
        <span className="h-3 w-3" style={{ background: "var(--rail, var(--paint-blue))" }} />
        <span className="h-1.5 w-14" style={{ background: "var(--rail, var(--paint-blue))" }} />
      </span>
      <div>
        <p className="eyebrow mb-2">The Good Year{year ? ` / ${year}` : ""}{section ? <span className="text-muted/80"> · {section}</span> : null}</p>
        <h1 className="display text-[2rem] leading-tight sm:text-[2.6rem]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, action, id }: { children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 id={id} className="eyebrow !text-[0.75rem]">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface-2/50 px-5 py-8 text-center">
      <p className="display text-2xl">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-4 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "gold" | "blush" | "sage" | "danger"; className?: string }) {
  const tones = {
    neutral: "bg-surface-2 text-muted",
    gold: "bg-gold-soft text-gold-ink",
    blush: "bg-blush-soft text-rose-ink",
    sage: "bg-sage-soft text-sage",
    danger: "bg-blush-soft text-danger",
  };
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

// ───────────── Progress ─────────────

export function ProgressBar({ value, label, tone = "gold", className }: { value: number; label: string; tone?: "gold" | "sage" | "blush"; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const color = tone === "sage" ? "bg-sage" : tone === "blush" ? "bg-rose-ink/70" : "progress-paint";
  return (
    <div className={cx("h-2 w-full overflow-hidden rounded-full bg-surface-2", className)} role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx("h-full rounded-full transition-[width] duration-500", color)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 64, label, children }: { value: number; size?: number; label: string; children?: ReactNode }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${v}%`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={6} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--paint-magenta)" strokeWidth={6} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <span className="absolute text-sm font-semibold">{children ?? `${v}%`}</span>
    </div>
  );
}

// ───────────── Form fields ─────────────

export function Label({ htmlFor, children, hint }: { htmlFor: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">
      {children}
      {hint && <span className="mt-0.5 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

/**
 * Text input / textarea that autosaves: commits after the user pauses typing (debounced) and on blur.
 */
export function AutoField({
  label, value, onSave, multiline, placeholder, hint, type = "text", className, inputClassName, debounce = 700, hideLabel, rows, min, max, step, required,
}: {
  label: string;
  value: string | number | null | undefined;
  onSave: (v: string) => void;
  multiline?: boolean;
  placeholder?: string;
  hint?: ReactNode;
  type?: string;
  className?: string;
  inputClassName?: string;
  debounce?: number;
  hideLabel?: boolean;
  rows?: number;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  required?: boolean;
}) {
  const id = useId();
  const [v, setV] = useState(value == null ? "" : String(value));
  const committed = useRef(v);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focused = useRef(false);

  useEffect(() => {
    if (focused.current) return;
    const next = value == null ? "" : String(value);
    setV(next);
    committed.current = next;
  }, [value]);

  const commit = (next: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (next === committed.current) return;
    if (required && !next.trim()) return;
    committed.current = next;
    onSave(next);
  };

  const common = {
    id,
    value: v,
    placeholder,
    "aria-describedby": hint ? `${id}-hint` : undefined,
    onFocus: () => (focused.current = true),
    onBlur: () => {
      focused.current = false;
      commit(v);
    },
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = e.target.value;
      setV(next);
      if (timer.current) clearTimeout(timer.current);
      if (type !== "date") timer.current = setTimeout(() => commit(next), debounce);
      else commit(next);
    },
    className: cx("field", inputClassName),
  };

  return (
    <div className={className}>
      <label htmlFor={id} className={cx("mb-1.5 block text-sm font-medium", hideLabel && "sr-only")}>{label}</label>
      {hint && !hideLabel && <p id={`${id}-hint`} className="-mt-1 mb-1.5 text-xs text-muted">{hint}</p>}
      {multiline ? <textarea rows={rows ?? 3} {...common} /> : <input type={type} min={min} max={max} step={step} {...common} />}
    </div>
  );
}

export function SelectField<T extends string>({
  label, value, onChange, options, className, hideLabel, hint,
}: {
  label: string;
  value: T | "" | null | undefined;
  onChange: (v: T | "") => void;
  options: { value: T | ""; label: string }[];
  className?: string;
  hideLabel?: boolean;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={cx("mb-1.5 block text-sm font-medium", hideLabel && "sr-only")}>{label}</label>
      {hint && !hideLabel && <p className="-mt-1 mb-1.5 text-xs text-muted">{hint}</p>}
      <select id={id} className="field pr-8" value={value ?? ""} onChange={(e) => onChange(e.target.value as T | "")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

export function Check({ checked, onChange, label, className, hideLabel, size = "md" }: { checked: boolean; onChange: (v: boolean) => void; label: string; className?: string; hideLabel?: boolean; size?: "sm" | "md" }) {
  const id = useId();
  const dim = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span className={cx("inline-flex items-center gap-2", className)}>
      <span className={cx("relative inline-flex shrink-0", dim)}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className={cx("peer cursor-pointer appearance-none rounded-full border-2 border-gold bg-surface transition checked:bg-gold", dim)}
        />
        <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute inset-0 hidden h-full w-full p-[2px] text-white peer-checked:block" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5.5 10.5l3 3 6-7" />
        </svg>
      </span>
      <label htmlFor={id} className={cx("cursor-pointer", hideLabel && "sr-only")}>{label}</label>
    </span>
  );
}

// ───────────── Dialog ─────────────

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="modal-title"
      className={cx("m-auto w-[calc(100%-2rem)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-[2px]", wide ? "max-w-3xl" : "max-w-lg")}
    >
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
            <h2 id="modal-title" className="display text-2xl">{title}</h2>
            <IconButton label="Close" onClick={onClose}><X size={18} /></IconButton>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="scrollbar-thin -mx-1 mb-5 flex gap-1 overflow-x-auto px-1 pb-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx("shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition min-h-10", value === t.value ? "bg-ink text-bg" : "bg-surface text-muted border border-line hover:text-ink")}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function ScriptureQuote({ text, reference, className }: { text?: string | null; reference?: string | null; className?: string }) {
  if (!text && !reference) return null;
  return (
    <figure className={cx("rounded-md border border-tan bg-tan-soft px-5 py-3 text-center", className)}>
      {text && <blockquote className="text-[1.02rem] leading-snug text-ink">“{text}”</blockquote>}
      {reference && <figcaption className="mt-1 text-xs font-bold text-tan-ink">{reference} · KJV</figcaption>}
    </figure>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton", className)} aria-hidden />;
}
