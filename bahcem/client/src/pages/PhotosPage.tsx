import { useMemo, useState } from "react";
import { Camera, Columns2, ImagePlus, Images, Plus, Sparkles, Trash2 } from "lucide-react";
import { formatDate, photoStatusLabels, plantGroupLabels, weekNumber, type PlantGroup } from "@/lib/garden";
import type { Photo, Store } from "@/lib/store";
import { Card, EmptyState, FilterChip, Hero, IconAction, MintButton, Pill, RichButton } from "@/components/bahcem/ui";
import { cn } from "@/lib/utils";

const byDate = (a: Photo, b: Photo) => a.photoDate.localeCompare(b.photoDate) || a.id - b.id;

export default function PhotosPage({ store, onAdd, onCompare, onDelete, onAsk }: { store: Store; onAdd: () => void; onCompare: () => void; onDelete: (id: number) => void; onAsk: () => void }) {
  const [group, setGroup] = useState<PlantGroup | "all">("all");
  const photos = store.photos;

  const view = useMemo(() => {
    const firstDate = new Map<string, string>();
    [...photos].sort(byDate).forEach(p => { const k = p.plantName ?? `#${p.id}`; if (!firstDate.has(k)) firstDate.set(k, p.photoDate); });
    const keyOf = (p: Photo) => p.plantName ?? `#${p.id}`;
    const weekOf = (p: Photo) => weekNumber(firstDate.get(keyOf(p)) ?? p.photoDate, p.photoDate);

    const groupCounts = new Map<PlantGroup, Set<string>>();
    photos.forEach(p => { const g = p.group ?? "diger"; groupCounts.set(g, (groupCounts.get(g) ?? new Set()).add(keyOf(p))); });
    const allPlants = new Set(photos.map(keyOf));

    const filtered = photos.filter(p => group === "all" || (p.group ?? "diger") === group).sort((a, b) => byDate(b, a));

    // Öne çıkan: en çok boy ölçümü olan bitki
    const measured = new Map<string, Photo[]>();
    filtered.forEach(p => { if (p.plantName && p.heightCm != null) measured.set(p.plantName, [...(measured.get(p.plantName) ?? []), p]); });
    const best = Array.from(measured.entries()).filter(([, l]) => l.length >= 2).sort((a, b) => b[1].length - a[1].length)[0];
    let featured: null | { name: string; series: Photo[]; latest: Photo } = null;
    if (best) {
      const series = [...best[1]].sort(byDate);
      const latest = filtered.filter(p => p.plantName === best[0]).sort((a, b) => byDate(b, a))[0];
      featured = { name: best[0], series, latest };
    }
    const prevHeight = (p: Photo) => {
      if (p.heightCm == null || !p.plantName) return null;
      const earlier = photos.filter(x => x.plantName === p.plantName && x.heightCm != null && byDate(x, p) < 0).sort((a, b) => byDate(b, a))[0];
      return earlier ? p.heightCm - (earlier.heightCm as number) : null;
    };
    return { weekOf, groupCounts, allPlants, filtered, featured, prevHeight };
  }, [photos, group]);

  const { weekOf, groupCounts, allPlants, filtered, featured, prevHeight } = view;
  const latestUpdate = photos.length ? [...photos].sort(byDate).at(-1)!.photoDate : null;
  const grid = filtered.filter(p => p.id !== featured?.latest.id);

  const tiles = featured ? (featured.series.length >= 3 ? [featured.series[0], featured.series[Math.floor(featured.series.length / 2)], featured.series.at(-1)!] : featured.series) : [];
  const delta = featured ? (featured.series.at(-1)!.heightCm as number) - (featured.series[0].heightCm as number) : 0;

  return (
    <>
      <Hero
        eyebrow={`${allPlants.size} Aktif Bitki · ${photos.length} Fotoğraf Kaydı`}
        title={<>Büyüme arşivi ve <em>gözlemler</em></>}
        body="Fidanlarının haftalık boy değişimini, yaprak sağlığını ve mevsimsel dönüşümünü tek galeride takip et."
        actions={<><MintButton icon={ImagePlus} onClick={onAdd}>Yeni Fotoğraf Yükle</MintButton><RichButton icon={Columns2} onClick={onCompare}>Öncesi &amp; Sonrası</RichButton><RichButton icon={Sparkles} onClick={onAsk}>Oforge AI'ye sor</RichButton></>}
      />

      {photos.length === 0 ? (
        <EmptyState icon={Images} title="Albümün henüz boş" copy="Fidanlarının ilk karesini ekle; ilerleyen haftalarda boy ve durum değişimini burada karşılaştırırsın." action={<MintButton icon={Camera} onClick={onAdd} className="!bg-emerald-deep !text-mint-text">İlk fotoğrafı ekle</MintButton>} />
      ) : (
        <>
          <section aria-label="Bölge ve tür filtreleri" className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar lg:flex-wrap max-w-full">
              <FilterChip active={group === "all"} onClick={() => setGroup("all")}>Tümü ({allPlants.size})</FilterChip>
              {(Object.keys(plantGroupLabels) as PlantGroup[]).filter(g => groupCounts.has(g)).map(g => (
                <FilterChip key={g} active={group === g} onClick={() => setGroup(g)}>{plantGroupLabels[g]} ({groupCounts.get(g)!.size})</FilterChip>
              ))}
            </div>
            {latestUpdate && <span className="hidden sm:inline font-mono text-mono-sm text-ink-moss tabular-nums">Son güncelleme: {formatDate(latestUpdate)}</span>}
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-stretch">
            {featured && (
              <Card className="lg:col-span-5 justify-between">
                <div className="flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-emerald-mid uppercase tracking-wider">Zaman Çizelgesi</span>
                    <Pill>{delta >= 0 ? "+" : ""}{Math.round(delta * 10) / 10} cm</Pill>
                  </div>
                  <h2 className="font-headline text-headline-sm lg:text-headline-md text-ink-forest">{featured.name}</h2>
                  {(featured.latest.note || featured.latest.area) && <p className="font-body text-body-md text-ink-moss text-pretty">{featured.latest.note || featured.latest.area}</p>}
                </div>
                <div className="relative rounded-tile overflow-hidden border border-sage-border">
                  <img src={featured.latest.url} alt={`${featured.name} ${weekOf(featured.latest)}. hafta görünümü`} className="w-full h-44 lg:h-64 object-cover" />
                  <Pill tone="dark" className="absolute top-3 left-3">{weekOf(featured.latest)}. Hafta · {formatDate(featured.latest.photoDate, { day: "numeric", month: "long" })}</Pill>
                  <div className="absolute top-2 right-2"><IconAction label="Fotoğrafı sil" icon={Trash2} onClick={() => onDelete(featured.latest.id)} dark /></div>
                </div>
                <div className={cn("grid gap-gutter-sm pt-gutter-sm border-t border-sage-border", tiles.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
                  {tiles.map((p, i) => {
                    const last = i === tiles.length - 1;
                    return (
                      <div key={p.id} className={cn("flex flex-col gap-gutter-xs p-gutter-sm rounded-tile", last ? "bg-emerald-deep text-mint-text" : "bg-sage-card")}>
                        <span className={cn("font-mono text-mono-sm tabular-nums", last ? "text-mint-glow" : "text-ink-moss")}>{weekOf(p)}. Hafta</span>
                        <span className={cn("font-title text-title-md tabular-nums", last ? "text-mint-text" : "text-ink-forest")}>{p.heightCm} cm</span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            <div className={cn("grid grid-cols-1 md:grid-cols-2 gap-gutter-md lg:gap-gutter-lg", featured ? "lg:col-span-7" : "lg:col-span-12 lg:grid-cols-3")}>
              {grid.map(p => {
                const d = prevHeight(p);
                const badge = d !== null ? `${d >= 0 ? "+" : ""}${Math.round(d * 10) / 10} cm` : p.status ? photoStatusLabels[p.status] : null;
                return (
                  <Card key={p.id} className="!p-gutter-md gap-gutter-sm lg:gap-gutter-md">
                    <div className="relative rounded-tile overflow-hidden">
                      <img src={p.url} alt={p.plantName ?? "Bitki fotoğrafı"} className="w-full h-40 lg:h-48 object-cover" loading="lazy" />
                      <Pill tone="dark" className="absolute top-3 left-3">{weekOf(p)}. Hafta</Pill>
                      <div className="absolute top-2 right-2"><IconAction label="Fotoğrafı sil" icon={Trash2} onClick={() => onDelete(p.id)} dark /></div>
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <h3 className="font-title text-title-md lg:text-title-lg text-ink-forest truncate">{p.plantName ?? p.caption ?? "Fotoğraf"}</h3>
                        {badge && <Pill>{badge}</Pill>}
                      </div>
                      <span className="font-body text-body-md text-ink-moss">{[p.area, formatDate(p.photoDate, { day: "numeric", month: "long" })].filter(Boolean).join(" · ")}</span>
                      {(p.note || p.caption) && <p className="font-body text-body-md text-ink-forest text-pretty mt-1 line-clamp-3">{p.note || p.caption}</p>}
                    </div>
                  </Card>
                );
              })}
              <article className="rounded-card bg-emerald-deep text-mint-text p-gutter-lg flex flex-col justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-sm">
                  <div className="w-12 h-12 rounded-full bg-emerald-rich flex items-center justify-center text-mint-glow"><Camera size={24} aria-hidden /></div>
                  <h3 className="font-headline text-headline-sm text-mint-text">Haftalık çekim alışkanlığı</h3>
                  <p className="font-body text-body-md text-sage-card text-pretty">Her hafta aynı açıdan fotoğraf çekersen mevsimlik büyüme hızını kolayca karşılaştırırsın.</p>
                </div>
                <MintButton small icon={Plus} onClick={onAdd} className="self-start">Fotoğraf Ekle</MintButton>
              </article>
            </div>
          </section>
        </>
      )}
    </>
  );
}
