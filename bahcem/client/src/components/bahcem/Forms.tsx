import { useMemo, useRef, useState, type FormEvent } from "react";
import { Camera, CheckCircle2, ImagePlus, Images } from "lucide-react";
import { toast } from "sonner";
import { expenseLabels, formatDate, photoStatusLabels, plantGroupLabels, taskLabels, todayIso, weekNumber, type ExpenseCategory, type PhotoStatus, type PlantGroup, type TaskKind } from "@/lib/garden";
import type { Photo } from "@/lib/store";
import { cn } from "@/lib/utils";
import { DeepButton, Field, Modal, Pill, RichButton, fieldCls } from "./ui";

/* ------------------------------------------------------------------ */
/* Harcama / günlük / bakım işi formu                                  */
/* ------------------------------------------------------------------ */
export type RecordKind = "expense" | "entry" | "task";
export type RecordValue =
  | { type: "expense"; title: string; category: ExpenseCategory; amount: number; expenseDate: string; note: string; rate: number | null }
  | { type: "entry"; title: string; plantName: string; entryDate: string; note: string }
  | { type: "task"; title: string; kind: TaskKind; dueDate: string; note: string };

const meta: Record<RecordKind, { title: string; button: string; desc: string }> = {
  expense: { title: "Yeni Harcama", button: "Harcamayı Kaydet", desc: "Bahçen için yaptığın harcamayı unutulmadan ekle." },
  entry: { title: "Günlüğe Not Ekle", button: "Notu Kaydet", desc: "Bugün bahçende neler olduğunu birkaç cümleyle yaz." },
  task: { title: "Yeni Görev Planla", button: "Görevi Planla", desc: "Küçük bir hatırlatma, bakımını kolaylaştırır." },
};

export function RecordDialog({ kind, defaultDate, plants, onClose, onSave }: { kind: RecordKind; defaultDate: string; plants: string[]; onClose: () => void; onSave: (v: RecordValue) => void }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("toprak");
  const [taskKind, setTaskKind] = useState<TaskKind>("ilaclama");
  const [plant, setPlant] = useState("");
  const m = meta[kind];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { toast.error("Lütfen bir başlık yaz."); return; }
    if (kind === "expense") {
      const n = Number(amount.replace(",", "."));
      if (!Number.isFinite(n) || n <= 0) { toast.error("Geçerli bir tutar gir."); return; }
      onSave({ type: "expense", title: title.trim(), category, amount: n, expenseDate: date, note: note.trim(), rate: Number(rate.replace(",", ".")) || null });
    } else if (kind === "entry") {
      if (!note.trim()) { toast.error("Not alanı boş kalmasın."); return; }
      onSave({ type: "entry", title: title.trim(), plantName: plant.trim(), entryDate: date, note: note.trim() });
    } else {
      onSave({ type: "task", title: title.trim(), kind: taskKind, dueDate: date, note: note.trim() });
    }
  };

  return (
    <Modal title={m.title} onClose={onClose}>
      <p className="font-body text-body-md text-ink-moss">{m.desc}</p>
      <form onSubmit={submit} className="rounded-card bg-sage-surface border border-sage-border p-gutter-md flex flex-col gap-gutter-md">
        <Field label={kind === "expense" ? "Harcama kalemi" : kind === "entry" ? "Başlık" : "Görev"} htmlFor="f-title">
          <input id="f-title" autoFocus className={fieldCls} value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === "expense" ? "Örn. Solucan gübresi (20 kg)" : kind === "entry" ? "Örn. Yeni sürgünler çıktı" : "Örn. Bordo bulamacı ilaçlama"} />
        </Field>
        {kind === "expense" && (
          <div className="grid grid-cols-2 gap-gutter-md">
            <Field label="Kategori" htmlFor="f-cat">
              <select id="f-cat" className={fieldCls} value={category} onChange={e => setCategory(e.target.value as ExpenseCategory)}>
                {Object.entries(expenseLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Tutar (₺)" htmlFor="f-amt">
              <input id="f-amt" inputMode="decimal" className={cn(fieldCls, "font-mono tabular-nums")} value={amount} onChange={e => setAmount(e.target.value)} placeholder="0,00" />
            </Field>
          </div>
        )}
        {kind === "expense" && (
          <Field label="Dolar kuru (₺, isteğe bağlı)" htmlFor="f-rate">
            <input id="f-rate" inputMode="decimal" className={cn(fieldCls, "font-mono tabular-nums")} value={rate} onChange={e => setRate(e.target.value)} placeholder="Örn. 46,30" />
          </Field>
        )}
        {kind === "task" && (
          <Field label="Bakım türü" htmlFor="f-kind">
            <select id="f-kind" className={fieldCls} value={taskKind} onChange={e => setTaskKind(e.target.value as TaskKind)}>
              {Object.entries(taskLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        )}
        {kind === "entry" && (
          <Field label="Bitki (isteğe bağlı)" htmlFor="f-plant">
            <input id="f-plant" list="plant-list" className={fieldCls} value={plant} onChange={e => setPlant(e.target.value)} placeholder="Örn. Gemlik Zeytin Fidanı" />
            <datalist id="plant-list">{plants.map(p => <option key={p} value={p} />)}</datalist>
          </Field>
        )}
        <Field label="Tarih" htmlFor="f-date"><input id="f-date" type="date" className={cn(fieldCls, "font-mono")} value={date} onChange={e => setDate(e.target.value)} required /></Field>
        <Field label={kind === "entry" ? "Gözlem notu" : "Not (isteğe bağlı)"} htmlFor="f-note">
          <textarea id="f-note" rows={3} className={fieldCls} value={note} onChange={e => setNote(e.target.value)} />
        </Field>
        <div className="sticky bottom-0 bg-sage-surface py-gutter-sm flex flex-col">
          <DeepButton type="submit" icon={CheckCircle2}>{m.button}</DeepButton>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Yeni fotoğraf yükle                                                 */
/* ------------------------------------------------------------------ */
export type PhotoDraft = { file: File; photoDate: string; plantName: string; group: PlantGroup; area: string; heightCm: number | null; status: PhotoStatus; note: string };

export function PhotoUploadDialog({ photos, busy, onClose, onSave }: { photos: Photo[]; busy: boolean; onClose: () => void; onSave: (d: PhotoDraft) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [plant, setPlant] = useState("");
  const [group, setGroup] = useState<PlantGroup>("meyve");
  const [area, setArea] = useState("");
  const [height, setHeight] = useState("");
  const [status, setStatus] = useState<PhotoStatus>("saglikli");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayIso());

  const plants = useMemo(() => Array.from(new Set(photos.map(p => p.plantName).filter(Boolean) as string[])), [photos]);
  const firstDate = useMemo(() => {
    const own = photos.filter(p => p.plantName && p.plantName.trim().toLowerCase() === plant.trim().toLowerCase()).map(p => p.photoDate).sort();
    return own[0] ?? date;
  }, [photos, plant, date]);

  const pick = (f?: File) => {
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) { toast.error("JPEG, PNG veya WebP fotoğraf seç."); return; }
    if (f.size > 8 * 1024 * 1024) { toast.error("Fotoğraf 8 MB sınırını aşamaz."); return; }
    if (preview) URL.revokeObjectURL(preview);
    setFile(f); setPreview(URL.createObjectURL(f));
  };
  const onPlantChange = (v: string) => {
    setPlant(v);
    const known = photos.find(p => p.plantName?.trim().toLowerCase() === v.trim().toLowerCase());
    if (known) { if (known.group) setGroup(known.group); if (known.area) setArea(known.area); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!file) { toast.error("Önce bir fotoğraf seç."); return; }
    if (!plant.trim()) { toast.error("Bitki adını yaz."); return; }
    const h = height.trim() ? Number(height.replace(",", ".")) : null;
    if (h !== null && (!Number.isFinite(h) || h < 0)) { toast.error("Boy değerini sayı olarak gir."); return; }
    onSave({ file, photoDate: date, plantName: plant.trim(), group, area: area.trim(), heightCm: h, status, note: note.trim() });
  };

  return (
    <Modal title="Yeni Fotoğraf Yükle" onClose={onClose} fullMobile aside={<span className="hidden sm:inline font-mono text-mono-sm text-ink-moss tabular-nums">{formatDate(date, { day: "numeric", month: "short" })}</span>}>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <section className="rounded-card bg-emerald-deep text-mint-text p-gutter-md flex flex-col gap-gutter-md">
        {preview ? (
          <div className="relative rounded-tile overflow-hidden border border-emerald-mid">
            <img src={preview} alt="Seçilen bitki fotoğrafı" className="w-full h-48 sm:h-64 object-cover" />
            <Pill tone="dark" className="absolute top-3 left-3">{weekNumber(firstDate, date)}. Hafta</Pill>
          </div>
        ) : (
          <button type="button" onClick={() => fileRef.current?.click()} className="rounded-tile border border-dashed border-emerald-mid h-48 flex flex-col items-center justify-center gap-gutter-sm text-mint-glow hover:bg-emerald-rich transition-colors">
            <ImagePlus size={30} aria-hidden /><span className="font-label text-label-lg">Fotoğraf seç veya çek</span>
            <span className="font-body text-body-md text-sage-card">JPEG, PNG veya WebP · en fazla 8 MB</span>
          </button>
        )}
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col min-w-0">
            <span className="font-title text-title-md text-mint-text truncate">{plant || "Bitki adı"}</span>
            <span className="font-mono text-mono-sm text-sage-card tabular-nums truncate">{[area, formatDate(date)].filter(Boolean).join(" · ")}</span>
          </div>
          {preview && <RichButton small icon={Camera} onClick={() => fileRef.current?.click()}>Değiştir</RichButton>}
        </div>
      </section>

      <form onSubmit={submit} className="rounded-card bg-sage-surface border border-sage-border p-gutter-md flex flex-col gap-gutter-md">
        <Field label="Bitki" htmlFor="p-plant">
          <input id="p-plant" list="photo-plants" className={fieldCls} value={plant} onChange={e => onPlantChange(e.target.value)} placeholder="Örn. Gemlik Zeytin Fidanı" />
          <datalist id="photo-plants">{plants.map(p => <option key={p} value={p} />)}</datalist>
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <Field label="Grup" htmlFor="p-group">
            <select id="p-group" className={fieldCls} value={group} onChange={e => setGroup(e.target.value as PlantGroup)}>
              {Object.entries(plantGroupLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Konum" htmlFor="p-area"><input id="p-area" className={fieldCls} value={area} onChange={e => setArea(e.target.value)} placeholder="Örn. Kuzey Bahçe" /></Field>
          <Field label="Güncel boy (cm)" htmlFor="p-h"><input id="p-h" inputMode="decimal" className={cn(fieldCls, "font-mono tabular-nums")} value={height} onChange={e => setHeight(e.target.value)} placeholder="115" /></Field>
          <Field label="Çekim tarihi" htmlFor="p-date"><input id="p-date" type="date" className={cn(fieldCls, "font-mono")} value={date} onChange={e => setDate(e.target.value)} required /></Field>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-ink-forest">Genel durum</span>
          <div className="flex flex-wrap gap-gutter-xs" role="radiogroup" aria-label="Genel durum">
            {(Object.keys(photoStatusLabels) as PhotoStatus[]).map(k => (
              <button key={k} type="button" role="radio" aria-checked={status === k} onClick={() => setStatus(k)} className={cn("min-h-10 px-gutter-md rounded-full font-label text-label-md transition-colors", status === k ? "bg-emerald-deep text-mint-text" : "bg-sage-card border border-sage-border text-ink-forest hover:bg-sage-border")}>{photoStatusLabels[k]}</button>
            ))}
          </div>
        </div>
        <Field label="Gözlem notu" htmlFor="p-note"><textarea id="p-note" rows={3} className={fieldCls} value={note} onChange={e => setNote(e.target.value)} placeholder="Yeni sürgünler, yaprak rengi, bakım ihtiyacı…" /></Field>
        <DeepButton type="submit" icon={CheckCircle2} disabled={busy}>{busy ? "Kaydediliyor…" : "Fotoğrafı Kaydet"}</DeepButton>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Öncesi & sonrası                                                    */
/* ------------------------------------------------------------------ */
export function CompareDialog({ photos, onClose }: { photos: Photo[]; onClose: () => void }) {
  const byPlant = useMemo(() => {
    const map = new Map<string, Photo[]>();
    photos.forEach(p => { if (p.plantName) map.set(p.plantName, [...(map.get(p.plantName) ?? []), p]); });
    return Array.from(map.entries()).filter(([, l]) => l.length >= 2).map(([name, list]) => [name, [...list].sort((a, b) => a.photoDate.localeCompare(b.photoDate))] as const);
  }, [photos]);
  const [selected, setSelected] = useState(byPlant[0]?.[0] ?? "");
  const list = byPlant.find(([n]) => n === selected)?.[1];
  const first = list?.[0], last = list?.[list.length - 1];
  const delta = first?.heightCm != null && last?.heightCm != null ? last.heightCm - first.heightCm : null;

  return (
    <Modal title="Öncesi & Sonrası" onClose={onClose} wide>
      {!list || !first || !last ? (
        <div className="flex flex-col items-center text-center gap-gutter-sm p-gutter-lg">
          <Images size={28} className="text-emerald-mid" aria-hidden />
          <p className="font-body text-body-md text-ink-moss max-w-sm">Karşılaştırma için aynı bitkiye ait en az iki fotoğraf gerekir. Aynı bitki adıyla yeni bir kare ekle.</p>
        </div>
      ) : (
        <>
          <Field label="Bitki" htmlFor="cmp-plant">
            <select id="cmp-plant" className={fieldCls} value={selected} onChange={e => setSelected(e.target.value)}>{byPlant.map(([n]) => <option key={n}>{n}</option>)}</select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            {[first, last].map((p, i) => (
              <figure key={p.id} className="rounded-card bg-sage-surface border border-sage-border p-gutter-sm flex flex-col gap-gutter-sm">
                <div className="relative rounded-tile overflow-hidden"><img src={p.url} alt={`${p.plantName} ${i ? "sonrası" : "öncesi"}`} className="w-full h-56 object-cover" /><Pill tone="dark" className="absolute top-3 left-3">{i ? "Sonrası" : "Öncesi"} · {weekNumber(first.photoDate, p.photoDate)}. Hafta</Pill></div>
                <figcaption className="flex items-center justify-between px-gutter-xs"><span className="font-mono text-mono-sm text-ink-moss tabular-nums">{formatDate(p.photoDate, { day: "numeric", month: "long", year: "numeric" })}</span>{p.heightCm != null && <span className="font-title text-title-md tabular-nums">{p.heightCm} cm</span>}</figcaption>
              </figure>
            ))}
          </div>
          {delta !== null && <p className="text-center font-headline text-headline-sm text-emerald-deep">{delta >= 0 ? "+" : ""}{delta} cm değişim</p>}
        </>
      )}
    </Modal>
  );
}
