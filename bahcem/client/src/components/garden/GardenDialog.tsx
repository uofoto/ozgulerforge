import { useEffect, type FormEvent } from "react";
import { X, ShieldCheck } from "lucide-react";
import { expenseLabels, taskLabels, todayIso, type ExpenseCategory, type TaskKind } from "@/lib/garden";

export type GardenDialogKind = "expense" | "entry" | "task";
export type GardenFormValue =
  | { type: "expense"; title: string; category: ExpenseCategory; amount: number; expenseDate: string; note: string }
  | { type: "entry"; title: string; plantName: string; entryDate: string; note: string }
  | { type: "task"; title: string; kind: TaskKind; dueDate: string; note: string };

const titles: Record<GardenDialogKind, string> = {
  expense: "Harcamayı kaydet", entry: "Günlüğe not ekle", task: "Bakım işi planla",
};
const descriptions: Record<GardenDialogKind, string> = {
  expense: "Bahçen için yaptığın harcamayı unutulmadan ekle.",
  entry: "Bugün bahçende neler olduğunu birkaç cümleyle yaz.",
  task: "Küçük bir hatırlatma, bakımını kolaylaştırır.",
};

export default function GardenDialog({ kind, pending, onClose, onSubmit, defaultDate = todayIso() }: {
  kind: GardenDialogKind; pending: boolean; onClose: () => void; onSubmit: (value: GardenFormValue) => void; defaultDate?: string;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    if (kind === "expense") {
      onSubmit({ type: kind, title: field("title"), category: field("category") as ExpenseCategory, amount: Number(field("amount")), expenseDate: field("date"), note: field("note") });
    } else if (kind === "entry") {
      onSubmit({ type: kind, title: field("title"), plantName: field("plantName"), entryDate: field("date"), note: field("note") });
    } else {
      onSubmit({ type: kind, title: field("title"), kind: field("kind") as TaskKind, dueDate: field("date"), note: field("note") });
    }
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <div className="modal-head"><div><span className="eyebrow">BAHÇE DEFTERİ</span><h2 id="dialog-title">{titles[kind]}</h2><p>{descriptions[kind]}</p></div><button className="icon-button" onClick={onClose} aria-label="Pencereyi kapat"><X size={19} /></button></div>
      <form onSubmit={submit} className="form-stack">
        <label className="field-label">{kind === "expense" ? "Harcama adı" : kind === "entry" ? "Başlık" : "Yapılacak iş"}
          <input autoFocus name="title" required maxLength={140} placeholder={kind === "expense" ? "Örn. Domates fideleri" : kind === "entry" ? "Örn. İlk yapraklar göründü" : "Örn. Fidanları sabah sula"} />
        </label>
        {kind === "expense" && <>
          <div className="form-grid"><label className="field-label">Tutar (₺)<input name="amount" type="number" min="0.01" step="0.01" required placeholder="0,00" /></label>
            <label className="field-label">Kategori<select name="category" defaultValue="diger">{Object.entries(expenseLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
          <label className="field-label">Tarih<input name="date" type="date" defaultValue={defaultDate} required /></label>
        </>}
        {kind === "entry" && <>
          <div className="form-grid"><label className="field-label">Bitki / fidan<input name="plantName" maxLength={100} placeholder="Örn. Limon fidanı" /></label><label className="field-label">Tarih<input name="date" type="date" defaultValue={defaultDate} required /></label></div>
          <label className="field-label">Notun<textarea name="note" required minLength={2} maxLength={8000} rows={5} placeholder="Bakım, hava, gözlem ya da aklında kalan küçük bir şey…" /></label>
        </>}
        {kind === "task" && <>
          <div className="form-grid"><label className="field-label">Bakım türü<select name="kind" defaultValue="sulama">{Object.entries(taskLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="field-label">Tarih<input name="date" type="date" defaultValue={defaultDate} required /></label></div>
          <label className="field-label">Not (isteğe bağlı)<textarea name="note" maxLength={1500} rows={3} placeholder="Uygulama alanı, saat veya hatırlatma…" /></label>
          <div className="safety-note"><ShieldCheck size={17} /><span>İlaçlama kayıtları yalnızca hatırlatma içindir. Ürün etiketini, koruyucu ekipmanı ve hasat aralığını mutlaka kontrol et.</span></div>
        </>}
        {kind === "expense" && <label className="field-label">Not (isteğe bağlı)<textarea name="note" maxLength={1500} rows={3} placeholder="Nerede kullandın?" /></label>}
        <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Vazgeç</button><button type="submit" className="button button-primary" disabled={pending}>{pending ? "Kaydediliyor…" : "Kaydı ekle"}</button></div>
      </form>
    </section>
  </div>;
}
