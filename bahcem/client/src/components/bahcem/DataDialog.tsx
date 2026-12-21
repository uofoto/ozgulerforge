import { useRef, useState } from "react";
import { Download, FileJson, ShieldAlert, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import type { Store } from "@/lib/store";
import { buildBackup, countItems, downloadBackup, mergeStores, parseBackup } from "@/lib/backup";
import { DeepButton, Modal, RichButton } from "./ui";

const Row = ({ label, value }: { label: string; value: number }) => (
  <div className="flex items-center justify-between p-gutter-sm rounded-tile bg-sage-card"><span className="font-body text-body-md text-ink-moss">{label}</span><span className="font-mono text-mono-md text-emerald-deep tabular-nums">{value}</span></div>
);

export function DataDialog({ store, onReplace, onClose }: { store: Store; onReplace: (s: Store) => void; onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<{ name: string; data: Store } | null>(null);
  const c = countItems(store);
  const kb = Math.round(buildBackup(store).length / 1024);

  const onFile = async (f?: File) => {
    if (!f) return;
    if (f.size > 60 * 1024 * 1024) { toast.error("Dosya çok büyük (en fazla 60 MB)."); return; }
    try { setIncoming({ name: f.name, data: parseBackup(await f.text()) }); }
    catch (e) { setIncoming(null); toast.error(e instanceof Error ? e.message : "Yedek okunamadı."); }
  };
  const apply = (mode: "merge" | "replace") => {
    if (!incoming) return;
    if (mode === "replace" && !window.confirm("Mevcut tüm kayıtların silinip yedektekilerle değiştirilecek. Devam edilsin mi?")) return;
    onReplace(mode === "merge" ? mergeStores(store, incoming.data) : incoming.data);
    toast.success(mode === "merge" ? "Yedek mevcut kayıtlarla birleştirildi." : "Yedek geri yüklendi.");
    setIncoming(null); onClose();
  };
  const wipe = () => {
    if (!window.confirm("Bu cihazdaki TÜM bahçe kayıtları kalıcı olarak silinsin mi? Önce yedek almanız önerilir.")) return;
    if (!window.confirm("SON UYARI: Emin misin? Silinen kayıtlar geri getirilemez.")) return;
    onReplace({ expenses: [], entries: [], tasks: [], photos: [] });
    toast.success("Tüm kayıtlar silindi."); onClose();
  };

  return (
    <Modal title="Veri ve Yedek" onClose={onClose}>
      <p className="font-body text-body-md text-ink-moss text-pretty">Kayıtların yalnızca bu cihazdaki tarayıcıda saklanır. Tarayıcı verisi temizlenirse silinir; bu yüzden zaman zaman JSON yedeği indirmeni öneririz. Cihaz değiştirirken de aynı dosyayı kullanabilirsin.</p>
      <section className="rounded-card bg-sage-surface border border-sage-border p-gutter-md flex flex-col gap-gutter-sm">
        <h3 className="font-headline text-headline-sm text-ink-forest">Şu anki kayıtlar</h3>
        <div className="grid grid-cols-2 gap-gutter-sm"><Row label="Harcama" value={c.expenses} /><Row label="Günlük notu" value={c.entries} /><Row label="Bakım işi" value={c.tasks} /><Row label="Fotoğraf" value={c.photos} /></div>
        <p className="font-mono text-mono-sm text-ink-moss tabular-nums">Yedek boyutu ≈ {kb.toLocaleString("tr-TR")} KB</p>
      </section>
      <DeepButton icon={Download} onClick={() => { downloadBackup(store); toast.success("Yedek dosyası indirildi."); }}>Yedeği indir (JSON)</DeepButton>

      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={e => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
      {!incoming ? (
        <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg rounded-full bg-sage-surface border border-sage-border text-ink-forest font-label text-label-lg hover:bg-sage-card transition-colors"><Upload size={20} aria-hidden />Yedekten geri yükle</button>
      ) : (
        <section className="rounded-card bg-emerald-deep text-mint-text p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm"><FileJson size={20} className="text-mint-glow shrink-0" aria-hidden /><span className="font-title text-title-md truncate">{incoming.name}</span></div>
          {(() => { const n = countItems(incoming.data); return <p className="font-body text-body-md text-sage-card">{n.expenses} harcama, {n.entries} not, {n.tasks} bakım işi, {n.photos} fotoğraf bulundu.</p>; })()}
          <div className="flex flex-col sm:flex-row gap-gutter-sm">
            <button type="button" onClick={() => apply("merge")} className="flex-1 min-h-12 px-gutter-md rounded-full bg-mint-glow text-emerald-deep font-label text-label-lg hover:bg-mint-text transition-colors">Mevcutlarla birleştir</button>
            <RichButton className="flex-1" onClick={() => apply("replace")}>Yerine koy</RichButton>
          </div>
          <button type="button" onClick={() => setIncoming(null)} className="self-start font-label text-label-md text-mint-glow underline underline-offset-2">Vazgeç</button>
        </section>
      )}

      <section className="rounded-card border border-sage-border p-gutter-md flex flex-col gap-gutter-sm">
        <h3 className="font-label text-label-lg text-ink-forest inline-flex items-center gap-gutter-xs"><ShieldAlert size={16} aria-hidden />Verilerimi sil</h3>
        <p className="font-body text-body-md text-ink-moss">Bu cihazdaki tüm kayıtları kalıcı olarak siler.</p>
        <button type="button" onClick={wipe} className="self-start inline-flex items-center gap-gutter-xs min-h-10 px-gutter-md rounded-full border border-emerald-mid text-emerald-deep font-label text-label-md hover:bg-sage-card transition-colors"><Trash2 size={16} aria-hidden />Tüm kayıtları sil</button>
      </section>
    </Modal>
  );
}
