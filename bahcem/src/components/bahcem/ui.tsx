import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------- Düğmeler ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon; small?: boolean };

export function MintButton({ icon: Icon, small, className, children, ...p }: BtnProps) {
  return (
    <button type="button" {...p} className={cn("inline-flex items-center justify-center gap-gutter-sm rounded-full bg-mint-glow text-emerald-deep hover:bg-mint-text transition-colors duration-150 font-label", small ? "min-h-10 px-gutter-md text-label-md" : "min-h-12 px-gutter-lg text-label-lg", className)}>
      {Icon && <Icon size={small ? 18 : 20} aria-hidden />}{children}
    </button>
  );
}
export function RichButton({ icon: Icon, small, className, children, ...p }: BtnProps) {
  return (
    <button type="button" {...p} className={cn("inline-flex items-center justify-center gap-gutter-sm rounded-full bg-emerald-rich border border-emerald-mid text-mint-text hover:bg-emerald-mid transition-colors duration-150 font-label", small ? "min-h-10 px-gutter-md text-label-md" : "min-h-12 px-gutter-lg text-label-lg", className)}>
      {Icon && <Icon size={small ? 18 : 20} className="text-mint-glow" aria-hidden />}{children}
    </button>
  );
}
export function DeepButton({ icon: Icon, className, children, ...p }: BtnProps) {
  return (
    <button type="button" {...p} className={cn("inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg rounded-full bg-emerald-deep text-mint-text hover:bg-emerald-rich transition-colors duration-150 font-label text-label-lg disabled:opacity-60", className)}>
      {Icon && <Icon size={20} className="text-mint-glow" aria-hidden />}{children}
    </button>
  );
}
export function FilterChip({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn("shrink-0 inline-flex items-center min-h-10 px-gutter-md rounded-full font-label text-label-md tabular-nums transition-colors", active ? "bg-emerald-deep text-mint-text" : "bg-sage-surface border border-sage-border text-ink-forest hover:bg-sage-card")}>
      {children}
    </button>
  );
}

/* ---------- Rozetler ve kartlar ---------- */
export function Pill({ tone = "soft", children, className }: { tone?: "dark" | "soft" | "outline" | "rich"; children: ReactNode; className?: string }) {
  const tones = {
    dark: "bg-emerald-deep text-mint-glow", soft: "bg-sage-card text-emerald-deep",
    outline: "bg-sage-surface border border-sage-border text-ink-forest", rich: "bg-emerald-rich text-mint-glow",
  };
  return <span className={cn("inline-flex items-center px-gutter-sm py-1 rounded-full font-label text-label-sm tabular-nums shrink-0", tones[tone], className)}>{children}</span>;
}
export function Card({ children, className, as: Tag = "article" }: { children: ReactNode; className?: string; as?: "article" | "section" | "div" }) {
  return <Tag className={cn("rounded-card bg-sage-surface border border-sage-border p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md", className)}>{children}</Tag>;
}
export function DeepCard({ children, className }: { children: ReactNode; className?: string }) {
  return <article className={cn("rounded-card bg-emerald-deep text-mint-text p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md", className)}>{children}</article>;
}
export function CardHeader({ title, aside, dark }: { title: string; aside?: ReactNode; dark?: boolean }) {
  return (
    <header className="flex items-center justify-between gap-gutter-sm">
      <h2 className={cn("font-headline text-headline-sm lg:text-headline-md", dark ? "text-mint-text" : "text-ink-forest")}>{title}</h2>
      {aside}
    </header>
  );
}

/** Sayfa başındaki zümrüt başlık kartı */
export function Hero({ eyebrow, title, body, actions, stats, children }: { eyebrow: string; title: ReactNode; body?: string; actions?: ReactNode; stats?: ReactNode; children?: ReactNode }) {
  return (
    <section className="rounded-card bg-emerald-deep text-mint-text p-gutter-lg lg:p-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
      <div className="flex flex-col gap-gutter-sm lg:gap-gutter-md max-w-prose">
        <span className="font-mono text-mono-sm text-mint-glow uppercase tracking-widest tabular-nums">{eyebrow}</span>
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-mint-text text-balance [&_em]:italic [&_em]:text-mint-glow [&_em]:font-medium">{title}</h1>
        {body && <p className="font-body text-body-md lg:text-body-lg text-sage-card text-pretty">{body}</p>}
        {children}
      </div>
      <div className="flex flex-col gap-gutter-md lg:items-end shrink-0">
        {actions && <div className="flex flex-wrap items-center gap-gutter-sm">{actions}</div>}
        {stats && <div className="flex items-center gap-gutter-lg">{stats}</div>}
      </div>
    </section>
  );
}
export function HeroStat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="flex flex-col">
      <span className={cn("font-headline text-headline-sm tabular-nums", accent ? "text-mint-glow" : "text-mint-text")}>{value}</span>
      <span className="font-label text-label-sm text-sage-card">{label}</span>
    </div>
  );
}
export function EmptyState({ icon: Icon, title, copy, action, dark }: { icon: LucideIcon; title: string; copy: string; action?: ReactNode; dark?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center text-center gap-gutter-sm p-gutter-lg rounded-tile border border-dashed", dark ? "border-emerald-mid text-mint-text" : "border-sage-border bg-sage-card/50 text-ink-forest")}>
      <span className={cn("w-12 h-12 rounded-full flex items-center justify-center", dark ? "bg-emerald-rich text-mint-glow" : "bg-emerald-deep text-mint-glow")}><Icon size={22} aria-hidden /></span>
      <h3 className="font-headline text-headline-sm">{title}</h3>
      <p className={cn("font-body text-body-md max-w-sm text-pretty", dark ? "text-sage-card" : "text-ink-moss")}>{copy}</p>
      {action}
    </div>
  );
}
export function IconAction({ label, icon: Icon, onClick, dark }: { label: string; icon: LucideIcon; onClick: () => void; dark?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={cn("inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors shrink-0", dark ? "text-sage-card hover:bg-emerald-mid" : "text-ink-moss hover:bg-sage-border")}>
      <Icon size={17} aria-hidden />
    </button>
  );
}

/* ---------- Form alanları ---------- */
export const fieldCls = "w-full rounded-tile bg-sage-card border border-sage-border text-ink-forest font-body text-body-md px-gutter-md py-gutter-sm outline-none focus:border-emerald-mid focus:ring-2 focus:ring-emerald-mid/30";
export function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-gutter-xs">
      <label htmlFor={htmlFor} className="font-label text-label-lg text-ink-forest">{label}</label>
      {children}
    </div>
  );
}

/* ---------- Pencere ---------- */
export function Modal({ title, onClose, children, wide, fullMobile, aside }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; fullMobile?: boolean; aside?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className={cn("fixed inset-0 z-50 flex justify-center bg-ink-forest/50 backdrop-blur-sm", fullMobile ? "items-stretch sm:items-center sm:p-gutter-md" : "items-end sm:items-center sm:p-gutter-md")} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cn("w-full bg-sage-canvas flex flex-col overflow-hidden shadow-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg", fullMobile ? "max-h-dvh sm:max-h-[92vh] sm:rounded-card" : "max-h-[92vh] rounded-t-card sm:rounded-card")}>
        <header className="flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm border-b border-sage-border bg-sage-canvas">
          <h2 className="font-headline text-headline-sm text-ink-forest">{title}</h2>
          <div className="flex items-center gap-gutter-sm">
            {aside}
            <button type="button" onClick={onClose} aria-label="Kapat" className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-sage-surface border border-sage-border text-ink-forest hover:bg-sage-card transition-colors"><X size={18} aria-hidden /></button>
          </div>
        </header>
        <div className="overflow-y-auto p-gutter-md flex flex-col gap-gutter-md safe-bottom">{children}</div>
      </div>
    </div>
  );
}
