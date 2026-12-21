import type { ReactNode } from "react";
import { Bell, BookOpen, CalendarDays, DatabaseBackup, Download, Home, Images, Sparkles, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PageId } from "@/lib/aiPrompts";
import { useOforge } from "@/components/ai/OforgeAI";
import type { LegalTab } from "./LegalDialog";

const asset = (f: string) => `${import.meta.env.BASE_URL}images/${f}`;

export const tabs: { id: PageId; label: string; short: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Genel Bakış", short: "Anasayfa", icon: Home },
  { id: "photos", label: "Gelişim Fotoğrafları", short: "Fotoğraflar", icon: Images },
  { id: "care", label: "Bakım ve İlaçlama", short: "Takvim", icon: CalendarDays },
  { id: "expenses", label: "Harcamalar", short: "Harcamalar", icon: Wallet },
  { id: "journal", label: "Bahçe Günlüğü", short: "Günlük", icon: BookOpen },
];

export function Shell({ page, onNavigate, overdue, canInstall, onInstall, onOpenData, onOpenLegal, children }: { page: PageId; onNavigate: (p: PageId) => void; overdue: number; canInstall: boolean; onInstall: () => void; onOpenData: () => void; onOpenLegal: (t: LegalTab) => void; children: ReactNode }) {
  const ai = useOforge();
  const dateLabel = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "short" }).format(new Date());
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-sage-canvas border-b border-sage-border">
        <div className="max-w-[1240px] mx-auto px-gutter-md lg:px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-x-gutter-sm gap-y-gutter-sm">
          <button type="button" onClick={() => onNavigate("overview")} className="flex items-center gap-gutter-sm min-w-0 text-left" aria-label="bahçem — Genel bakış">
            <img src={asset("bahcem-logo-v3.png")} alt="" width={76} height={76} className="w-14 h-14 lg:w-[76px] lg:h-[76px] shrink-0 drop-shadow-md" />
            <span className="hidden min-[430px]:block font-headline text-headline-sm lg:text-headline-md text-ink-forest truncate">Bahçe Günlüğün</span>
          </button>

          <div role="tablist" aria-label="Bahçem çalışma alanları" className="order-last hidden lg:flex w-full justify-center items-center gap-gutter-xs p-gutter-xs rounded-full bg-sage-card border border-sage-border">
            {tabs.map(t => (
              <button key={t.id} role="tab" type="button" aria-selected={page === t.id} onClick={() => onNavigate(t.id)} className={cn("flex-1 px-gutter-md py-gutter-sm rounded-full font-label text-label-lg transition-colors duration-150 whitespace-nowrap", page === t.id ? "bg-emerald-deep text-mint-text" : "text-ink-moss hover:bg-sage-surface")}>{t.label}</button>
            ))}
          </div>

          <div className="flex items-center gap-gutter-xs lg:gap-gutter-sm shrink-0">
            <span className="hidden md:inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-sage-surface border border-sage-border text-ink-forest font-label text-label-md capitalize">{dateLabel}</span>
            {canInstall && <button type="button" onClick={onInstall} className="hidden sm:inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md rounded-full bg-sage-surface border border-sage-border text-ink-forest font-label text-label-md hover:bg-sage-card"><Download size={16} aria-hidden />Yükle</button>}
            <button type="button" onClick={() => ai.open()} aria-label="Oforge AI'ye sor" className="inline-flex items-center gap-gutter-xs min-h-10 lg:min-h-11 px-gutter-sm lg:px-gutter-md rounded-full bg-emerald-deep text-mint-glow hover:bg-emerald-rich transition-colors"><Sparkles size={18} aria-hidden /><span className="hidden sm:inline font-label text-label-md text-mint-text">Oforge AI</span></button>
            <button type="button" onClick={onOpenData} aria-label="Veri ve yedek" title="Veri ve yedek" className="inline-flex items-center justify-center gap-gutter-xs min-w-10 h-10 lg:h-11 sm:px-gutter-md rounded-full bg-sage-surface border border-sage-border text-ink-forest hover:bg-sage-card transition-colors"><DatabaseBackup size={20} aria-hidden /><span className="hidden sm:inline font-label text-label-md">Yedek</span></button>
            <button type="button" onClick={() => onNavigate("care")} aria-label={overdue ? `Hatırlatıcılar, ${overdue} gecikmiş iş` : "Hatırlatıcılar"} className="relative inline-flex items-center justify-center w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-sage-surface border border-sage-border text-ink-forest hover:bg-sage-card transition-colors">
              <Bell size={20} aria-hidden />
              {overdue > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-emerald-deep text-mint-glow font-label text-[11px] flex items-center justify-center tabular-nums">{overdue}</span>}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-gutter-md lg:px-gutter-lg py-gutter-md lg:py-gutter-xl pb-gutter-lg lg:pb-gutter-xl flex flex-col gap-gutter-lg lg:gap-gutter-xl">{children}</main>

      <footer className="border-t border-sage-border pb-28 lg:pb-gutter-lg">
        <div className="max-w-[1240px] mx-auto px-gutter-md lg:px-gutter-lg py-gutter-lg flex flex-col items-center gap-gutter-sm text-center">
          <img src={asset("oforge-dark.png")} alt="Oforge" className="h-5 w-auto mix-blend-multiply opacity-80" />
          <nav aria-label="Yasal bağlantılar" className="flex flex-wrap items-center justify-center gap-x-gutter-md gap-y-gutter-xs font-label text-label-md text-ink-moss">
            <button type="button" onClick={() => onOpenLegal("privacy")} className="hover:text-emerald-deep underline-offset-2 hover:underline">Gizlilik ve KVKK</button>
            <button type="button" onClick={() => onOpenLegal("terms")} className="hover:text-emerald-deep underline-offset-2 hover:underline">Kullanım Şartları</button>
            <button type="button" onClick={() => onOpenLegal("licenses")} className="hover:text-emerald-deep underline-offset-2 hover:underline">Lisanslar</button>
            <button type="button" onClick={onOpenData} className="hover:text-emerald-deep underline-offset-2 hover:underline">Veri ve Yedek</button>
          </nav>
          <p className="font-body text-body-md text-ink-moss">© {new Date().getFullYear()} oforge. Tüm hakları saklıdır.</p>
          <a href="mailto:iletisim@ozgulerforge.com.tr" className="font-body text-body-md text-emerald-mid underline underline-offset-2 break-all">iletisim@ozgulerforge.com.tr</a>
        </div>
      </footer>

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
