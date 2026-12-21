import { downloadBackup } from "@/lib/backup";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { todayIso, type PhotoStatus } from "@/lib/garden";
import { promptsFor, type PageId } from "@/lib/aiPrompts";
import { useGardenStore, type Kind, type Store } from "@/lib/store";
import { OforgeProvider, useOforge } from "@/components/ai/OforgeAI";
import { Shell, tabs } from "@/components/bahcem/Shell";
import { CompareDialog, PhotoUploadDialog, RecordDialog, type PhotoDraft, type RecordKind, type RecordValue } from "@/components/bahcem/Forms";
import { DataDialog } from "@/components/bahcem/DataDialog";
import { LegalDialog, type LegalTab } from "@/components/bahcem/LegalDialog";
import OverviewPage from "./OverviewPage";
import PhotosPage from "./PhotosPage";
import CarePage from "./CarePage";
import ExpensesPage from "./ExpensesPage";
import JournalPage from "./JournalPage";

const ids = tabs.map(t => t.id) as string[];
const readHash = (): PageId => { const h = window.location.hash.replace("#", ""); return (ids.includes(h) ? h : "overview") as PageId; };

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1100 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Fotoğraf okunamadı.")); };
    img.src = url;
  });
}

type Dialog = { type: "record"; kind: RecordKind; date: string } | { type: "photo" } | { type: "compare" } | { type: "data" } | { type: "legal"; tab: LegalTab } | null;

function Garden({ store, add, remove, toggleTask, replaceAll }: { replaceAll: (s: Store) => void; store: Store; add: ReturnType<typeof useGardenStore>["add"]; remove: (k: Kind, id: number) => void; toggleTask: (id: number) => void }) {
  const ai = useOforge();
  const [page, setPage] = useState<PageId>(readHash);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => { const on = () => setPage(readHash()); window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, []);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener("beforeinstallprompt", on);
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, []);

  const navigate = useCallback((p: PageId) => { window.location.hash = p === "overview" ? "" : p; setPage(p); window.scrollTo({ top: 0 }); }, []);
  const install = async () => { if (!installPrompt) return; await installPrompt.prompt(); await installPrompt.userChoice; setInstallPrompt(null); };
  const ask = () => ai.open(promptsFor(page, store)[0].text);
  const confirmRemove = (kind: Kind, label: string) => (id: number) => { if (window.confirm(`Emin misin? ${label} kalıcı olarak silinecek.`)) { remove(kind, id); toast.success("Kayıt silindi."); } };
  const openRecord = (kind: RecordKind, date = todayIso()) => setDialog({ type: "record", kind, date });
  const plants = useMemo(() => Array.from(new Set([...store.photos.map(p => p.plantName), ...store.entries.map(e => e.plantName)].filter(Boolean) as string[])), [store.photos, store.entries]);

  const saveRecord = (v: RecordValue) => {
    if (v.type === "expense") add("expense", { title: v.title, category: v.category, amount: String(v.amount), expenseDate: v.expenseDate, note: v.note || null, rate: v.rate });
    if (v.type === "entry") add("entry", { title: v.title, plantName: v.plantName || null, entryDate: v.entryDate, note: v.note });
    if (v.type === "task") add("task", { title: v.title, kind: v.kind, dueDate: v.dueDate, note: v.note || null, completed: false });
    setDialog(null);
    toast.success("Kaydın bu cihazda saklandı.", { duration: 8000, action: { label: "Yedeği indir", onClick: () => downloadBackup(JSON.parse(localStorage.getItem("bahcem-local-data-v1") || "null") ?? store) } });
  };
  const savePhoto = async (d: PhotoDraft) => {
    setBusy(true);
    try {
      const url = await compressImage(d.file);
      add("photo", { url, photoDate: d.photoDate, plantName: d.plantName, caption: null, group: d.group, area: d.area || null, heightCm: d.heightCm, status: d.status as PhotoStatus, note: d.note || null });
      setDialog(null); toast.success("Fotoğraf bu cihazda saklandı.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Fotoğraf eklenemedi."); }
    finally { setBusy(false); }
  };

  const overdue = store.tasks.filter(t => !t.completed && t.dueDate < todayIso()).length;

  return (
    <Shell page={page} onNavigate={navigate} overdue={overdue} canInstall={!!installPrompt} onInstall={() => void install()} onOpenData={() => setDialog({ type: "data" })} onOpenLegal={tab => setDialog({ type: "legal", tab })}>
      {page === "overview" && <OverviewPage store={store} onNavigate={navigate} onAdd={k => (k === "photo" ? setDialog({ type: "photo" }) : openRecord(k))} onToggle={toggleTask} onAsk={ask} />}
      {page === "photos" && <PhotosPage store={store} onAdd={() => setDialog({ type: "photo" })} onCompare={() => setDialog({ type: "compare" })} onDelete={confirmRemove("photo", "Fotoğraf")} onAsk={ask} />}
      {page === "care" && <CarePage store={store} onAdd={() => openRecord("task")} onToggle={toggleTask} onDelete={confirmRemove("task", "Bu görev")} onAsk={ask} />}
      {page === "expenses" && <ExpensesPage store={store} onAdd={() => openRecord("expense")} onDelete={confirmRemove("expense", "Bu harcama")} onAsk={ask} />}
      {page === "journal" && <JournalPage store={store} onAdd={() => openRecord("entry")} onDelete={confirmRemove("entry", "Bu not")} onAsk={ask} />}

      {dialog?.type === "record" && <RecordDialog kind={dialog.kind} defaultDate={dialog.date} plants={plants} onClose={() => setDialog(null)} onSave={saveRecord} />}
      {dialog?.type === "photo" && <PhotoUploadDialog photos={store.photos} busy={busy} onClose={() => setDialog(null)} onSave={d => void savePhoto(d)} />}
      {dialog?.type === "data" && <DataDialog store={store} onReplace={replaceAll} onClose={() => setDialog(null)} />}
      {dialog?.type === "legal" && <LegalDialog initial={dialog.tab} onClose={() => setDialog(null)} />}
      {dialog?.type === "compare" && <CompareDialog photos={store.photos} onClose={() => setDialog(null)} />}
    </Shell>
  );
}

export default function Home() {
  const { store, add, remove, toggleTask, replaceAll } = useGardenStore();
  const [page, setPageForAi] = useState<PageId>(readHash);
  useEffect(() => { const on = () => setPageForAi(readHash()); window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, []);
  const prompts = useMemo(() => promptsFor(page, store), [page, store]);
  return (
    <OforgeProvider prompts={prompts}>
      <Garden store={store} add={add} remove={remove} toggleTask={toggleTask} replaceAll={replaceAll} />
    </OforgeProvider>
  );
}
