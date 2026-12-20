import type { ReactNode } from "react";
import { Bell, BookOpen, CalendarDays, Download, Home, Images, Leaf, Sparkles, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PageId } from "@/lib/aiPrompts";
import { useOforge } from "@/components/ai/OforgeAI";

export const tabs: { id: PageId; label: string; short: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Genel Bakış", short: "Anasayfa", icon: Home },
  { id: "photos", label: "Gelişim Fotoğrafları", short: "Fotoğraflar", icon: Images },
  { id: "care", label: "Bakım ve İlaçlama", short: "Takvim", icon: CalendarDays },
  { id: "expenses", label: "Harcamalar", short: "Harcamalar", icon: Wallet },
  { id: "journal", label: "Bahçe Günlüğü", short: "Günlük", icon: BookOpen },
];

export function Shell({ page, onNavigate, overdue, canInstall, onInstall, children }: { page: PageId; onNavigate: (p: PageId) => void; overdue: number; canInstall: boolean; onInstall: () => void; children: ReactNode }) {
  const ai = useOforge();
  const dateLabel = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "short" }).format(new Date());
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-sage-canvas border-b border-sage-border">
        <div className="max-w-[1240px] mx-auto px-gutter-md lg:px-gutter-lg py-gutter-sm lg:py-gutter-md flex items-center justify-between gap-gutter-md lg:gap-gutter-lg">
          <button type="button" onClick={() => onNavigate("overview")} className="flex items-center gap-gutter-sm shrink-0 text-left" aria-label="bahçem — Genel bakış">
            <span className="w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-emerald-deep flex items-center justify-center text-mint-glow"><Leaf size={20} aria-hidden /></span>
            <span className="flex flex-col">
              <span className="font-headline text-headline-sm text-ink-forest leading-none">bahçem</span>
              <span className="font-label text-label-sm text-ink-moss tracking-wider uppercase mt-0.5">Bahçe Günlüğün</span>
            </span>
          </button>

          <div role="tablist" aria-label="Bahçem çalışma alanları" className="hidden lg:inline-flex items-center gap-gutter-xs p-gutter-xs rounded-full bg-sage-card border border-sage-border">
            {tabs.map(t => (
              <button key={t.id} role="tab" type="button" aria-selected={page === t.id} onClick={() => onNavigate(t.id)} className={cn("px-gutter-md xl:px-gutter-lg py-gutter-sm rounded-full font-label text-label-lg transition-colors duration-150 whitespace-nowrap", page === t.id ? "bg-emerald-deep text-mint-text" : "text-ink-moss hover:bg-sage-surface")}>{t.label}</button>
            ))}
          </div>

          <div className="flex items-center gap-gutter-xs lg:gap-gutter-sm shrink-0">
            <span className="hidden xl:inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-sage-surface border border-sage-border text-ink-forest font-label text-label-md capitalize">{dateLabel}</span>
            {canInstall && <button type="button" onClick={onInstall} className="hidden sm:inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md rounded-full bg-sage-surface border border-sage-border text-ink-forest font-label text-label-md hover:bg-sage-card"><Download size={16} aria-hidden />Yükle</button>}
            <button type="button" onClick={() => ai.open()} aria-label="Oforge AI'ye sor" className="inline-flex items-center gap-gutter-xs min-h-10 lg:min-h-11 px-gutter-sm lg:px-gutter-md rounded-full bg-emerald-deep text-mint-glow hover:bg-emerald-rich transition-colors"><Sparkles size={18} aria-hidden /><span className="hidden sm:inline font-label text-label-md text-mint-text">Oforge AI</span></button>
            <button type="button" onClick={() => onNavigate("care")} aria-label={overdue ? `Hatırlatıcılar, ${overdue} gecikmiş iş` : "Hatırlatıcılar"} className="relative inline-flex items-center justify-center w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-sage-surface border border-sage-border text-ink-forest hover:bg-sage-card transition-colors">
              <Bell size={20} aria-hidden />
              {overdue > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-emerald-deep text-mint-glow font-label text-[11px] flex items-center justify-center tabular-nums">{overdue}</span>}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-gutter-md lg:px-gutter-lg py-gutter-md lg:py-gutter-xl pb-28 lg:pb-gutter-xl flex flex-col gap-gutter-lg lg:gap-gutter-xl">{children}</main>

      <nav aria-label="Ana gezinme" className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-sage-surface border-t border-sage-border px-gutter-sm py-gutter-xs safe-bottom">
        <div className="grid grid-cols-5 gap-gutter-xs">
          {tabs.map(t => (
            <button key={t.id} type="button" onClick={() => onNavigate(t.id)} aria-current={page === t.id ? "page" : undefined} className={cn("flex flex-col items-center justify-center py-1.5 rounded-tile transition-colors", page === t.id ? "text-emerald-deep" : "text-ink-moss hover:text-emerald-deep")}>
              <t.icon size={22} strokeWidth={page === t.id ? 2.6 : 1.8} aria-hidden />
              <span className="font-label text-label-sm mt-0.5">{t.short}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
