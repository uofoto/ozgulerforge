import { useEffect, useRef, useState, type FormEvent } from "react";
import { Archive, CalendarDays, Camera, ImagePlus, Leaf, Upload, X } from "lucide-react";
import { formatDate, todayIso } from "@/lib/garden";

type Photo = { id: number; caption: string | null; plantName: string | null; photoDate: string; url: string };

export default function PhotoGallery({ photos, loading, onUpload, onArchive, uploading }: {
  photos: Photo[]; loading: boolean; onUpload: (file: File, metadata: { caption: string; plantName: string; photoDate: string }) => void; onArchive: (id: number) => void; uploading: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [plantName, setPlantName] = useState("");
  const [photoDate, setPhotoDate] = useState(todayIso());
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleFile = (next: File | undefined) => {
    if (!next) return;
    setFile(next);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (file) onUpload(file, { caption, plantName, photoDate });
  };
  const close = () => { setFile(null); setCaption(""); setPlantName(""); setPhotoDate(todayIso()); };

  return <>
    <div className="gallery-toolbar"><div><span className="eyebrow">GELİŞİM ALBÜMÜ</span><h2>Bahçenden kareler</h2><p>Fidelerin büyümesini zaman içinde izle.</p></div><button className="button button-primary" onClick={() => inputRef.current?.click()}><ImagePlus size={17} /> Fotoğraf ekle</button><input ref={inputRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => handleFile(event.target.files?.[0])} /></div>
    {loading ? <div className="panel loading-panel">Fotoğrafların yükleniyor…</div> : photos.length === 0 ? <div className="panel gallery-empty"><div className="empty-icon"><Camera size={25} /></div><h3>İlk kareyi sen ekle</h3><p>Yeni çıkan yaprakları, ilk çiçeği ya da hasat gününü kaydet. Fotoğrafların yalnızca hesabında saklanır.</p><button className="button button-outline" onClick={() => inputRef.current?.click()}><Upload size={16} /> Galeriden seç</button></div> : <div className="photo-grid">{photos.map(photo => <article className="photo-card" key={photo.id}>
      <div className="photo-image-wrap"><img src={photo.url} alt={photo.caption || photo.plantName || "Bahçe gelişim fotoğrafı"} loading="lazy" /><button className="photo-archive" onClick={() => onArchive(photo.id)} aria-label="Fotoğrafı arşivle"><Archive size={16} /></button></div>
      <div className="photo-card-copy">{photo.plantName && <span className="photo-plant"><Leaf size={13} /> {photo.plantName}</span>}<strong>{photo.caption || "Bahçemden bir an"}</strong><span className="photo-date"><CalendarDays size={13} /> {formatDate(photo.photoDate, { day: "numeric", month: "long", year: "numeric" })}</span></div>
    </article>)}</div>}
    {file && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !uploading) close(); }}><section className="modal-card photo-modal" role="dialog" aria-modal="true" aria-labelledby="photo-dialog-title">
      <div className="modal-head"><div><span className="eyebrow">BAHÇE ALBÜMÜ</span><h2 id="photo-dialog-title">Bu anı kaydet</h2><p>Dosya en fazla 8 MB olabilir.</p></div><button className="icon-button" disabled={uploading} onClick={close} aria-label="Pencereyi kapat"><X size={19} /></button></div>
      <form className="form-stack" onSubmit={submit}><img className="upload-preview" src={preview} alt="Seçilen fotoğrafın önizlemesi" />
        <label className="field-label">Kısa bir başlık<input maxLength={180} value={caption} onChange={event => setCaption(event.target.value)} placeholder="Örn. İlk domates çiçeği" /></label>
        <div className="form-grid"><label className="field-label">Bitki / fidan<input maxLength={100} value={plantName} onChange={event => setPlantName(event.target.value)} placeholder="Örn. Kiraz domates" /></label><label className="field-label">Çekim tarihi<input type="date" required value={photoDate} onChange={event => setPhotoDate(event.target.value)} /></label></div>
        <div className="modal-actions"><button type="button" className="button button-quiet" disabled={uploading} onClick={close}>Vazgeç</button><button className="button button-primary" disabled={uploading}>{uploading ? "Yükleniyor…" : "Günlüğe ekle"}</button></div>
      </form>
    </section></div>}
  </>;
}
