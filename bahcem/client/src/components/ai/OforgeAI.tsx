import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ClipboardCopy, ExternalLink, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { AiPrompt } from "@/lib/aiPrompts";

/** Oforge AI adresi. Bahçem de ozgulerforge.com.tr üzerinde yayınlanıyorsa aynı kaynak (origin) olduğundan
 *  oturum ve anahtarlar iframe içinde de geçerli olur. */
export const OFORGE_URL = "https://ozgulerforge.com.tr/ai/";

type Ctx = { open: (prompt?: string) => void; close: () => void; isOpen: boolean };
const AiContext = createContext<Ctx>({ open: () => {}, close: () => {}, isOpen: false });
export const useOforge = () => useContext(AiContext);

/** Oforge AI sayfasındaki mesaj kutusuna yazar. Başka kaynaktaysa (cross-origin) false döner. */
function fillPrompt(frame: HTMLIFrameElement | null, text: string): boolean {
  try {
    const doc = frame?.contentDocument;
    const win = frame?.contentWindow as (Window & typeof globalThis) | null;
    if (!doc || !win) return false;
    const boxes = Array.from(doc.querySelectorAll("textarea")) as HTMLTextAreaElement[];
    const box = boxes.find(b => b.offsetParent !== null && !b.disabled) ?? boxes[0];
    if (!box) return false;
    const setter = Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype, "value")?.set;
    if (setter) setter.call(box, text); else box.value = text;
    box.dispatchEvent(new win.Event("input", { bubbles: true }));
    box.focus();
    return true;
  } catch { return false; }
}

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

export function OforgeProvider({ prompts, children }: { prompts: AiPrompt[]; children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const deliver = useCallback(async (text: string) => {
    window.clearInterval(timer.current);
    let tries = 0;
    const attempt = async () => {
      tries += 1;
      if (fillPrompt(frame.current, text)) {
        window.clearInterval(timer.current); pending.current = null;
        toast.success("Soru Oforge AI kutusuna yazıldı. Göndermek için Gönder'e bas.");
        return;
      }
      if (tries >= 8) {
        window.clearInterval(timer.current); pending.current = null;
        const ok = await copy(text);
        toast(ok ? "Soru panoya kopyalandı — Oforge AI kutusuna yapıştır." : "Soru otomatik yazılamadı; metni kendin yazabilirsin.");
      }
    };
    timer.current = window.setInterval(() => void attempt(), 500);
    void attempt();
  }, []);

  const open = useCallback((prompt?: string) => {
    setMounted(true); setOpen(true);
    if (prompt) { pending.current = prompt; if (frame.current) void deliver(prompt); }
  }, [deliver]);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => () => window.clearInterval(timer.current), []);
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  const value = useMemo(() => ({ open, close, isOpen }), [open, close, isOpen]);

  return (
    <AiContext.Provider value={value}>
      {children}
      {!isOpen && (
        <button type="button" onClick={() => open()} aria-label="Oforge AI'ye sor" className="fixed z-40 right-4 bottom-24 lg:right-8 lg:bottom-8 inline-flex items-center gap-gutter-sm h-14 px-gutter-md lg:px-gutter-lg rounded-full bg-emerald-deep text-mint-glow shadow-lg shadow-ink-forest/30 hover:bg-emerald-rich transition-colors">
          <Sparkles size={22} aria-hidden /><span className="hidden lg:inline font-label text-label-lg text-mint-text">Oforge AI'ye sor</span>
        </button>
      )}
      <div className={cn("fixed inset-0 z-50", isOpen ? "" : "pointer-events-none")} aria-hidden={!isOpen}>
        <div className={cn("absolute inset-0 bg-ink-forest/40 transition-opacity duration-200", isOpen ? "opacity-100" : "opacity-0")} onClick={close} />
        <aside role="dialog" aria-label="Oforge AI" className={cn("absolute right-0 top-0 bottom-0 w-full sm:w-[460px] bg-sage-canvas flex flex-col shadow-2xl transition-transform duration-300", isOpen ? "translate-x-0" : "translate-x-full")}>
          <header className="bg-emerald-deep text-mint-text px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="w-10 h-10 rounded-full bg-emerald-rich flex items-center justify-center text-mint-glow shrink-0"><Sparkles size={20} aria-hidden /></span>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-headline-sm leading-none">Oforge AI</span>
                <span className="font-mono text-mono-sm text-sage-card truncate">ozgulerforge.com.tr/ai</span>
              </div>
            </div>
            <div className="flex items-center gap-gutter-xs">
              <a href={OFORGE_URL} target="_blank" rel="noopener noreferrer" aria-label="Oforge AI'yi yeni sekmede aç" title="Yeni sekmede aç" className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-emerald-rich text-mint-glow hover:bg-emerald-mid transition-colors"><ExternalLink size={18} aria-hidden /></a>
              <button type="button" onClick={close} aria-label="Paneli kapat" className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-emerald-rich text-mint-glow hover:bg-emerald-mid transition-colors"><X size={20} aria-hidden /></button>
            </div>
          </header>
          <div className="px-gutter-md py-gutter-sm border-b border-sage-border bg-sage-surface flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-moss uppercase tracking-wider">Bahçe kayıtlarınla sor</span>
            <div className="flex gap-gutter-xs overflow-x-auto no-scrollbar -mx-1 px-1">
              {prompts.map(p => (
                <button key={p.label} type="button" onClick={() => (p.text ? void deliver(p.text) : frame.current?.contentWindow?.focus())} className="shrink-0 min-h-9 px-gutter-md rounded-full bg-sage-card border border-sage-border text-ink-forest font-label text-label-md hover:bg-sage-border transition-colors">{p.label}</button>
              ))}
            </div>
            <p className="font-body text-body-md text-ink-moss text-pretty text-[12px] leading-4 flex items-start gap-gutter-xs"><ClipboardCopy size={13} className="mt-0.5 shrink-0" aria-hidden />Soru önce mesaj kutusuna yazılır; sen "Gönder"e basmadan hiçbir şey paylaşılmaz.</p>
          </div>
          {mounted && (
            <iframe
              ref={frame}
              title="Oforge AI"
              src={OFORGE_URL}
              allow="clipboard-read; clipboard-write; microphone; camera"
              className="flex-1 w-full border-0 bg-white"
              onLoad={() => { if (pending.current) void deliver(pending.current); }}
            />
          )}
          <p className="px-gutter-md py-gutter-xs bg-sage-surface border-t border-sage-border font-body text-[12px] leading-4 text-ink-moss">Panel boş kalırsa <a className="underline" href={OFORGE_URL} target="_blank" rel="noopener noreferrer">Oforge AI'yi yeni sekmede aç</a>.</p>
        </aside>
      </div>
    </AiContext.Provider>
  );
}
