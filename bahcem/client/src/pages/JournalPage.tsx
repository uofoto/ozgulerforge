import { BookOpen, Leaf, Plus, Sparkles, Sprout, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/garden";
import type { Store } from "@/lib/store";
import { Card, EmptyState, Hero, IconAction, MintButton, RichButton } from "@/components/bahcem/ui";

export default function JournalPage({ store, onAdd, onDelete, onAsk }: { store: Store; onAdd: () => void; onDelete: (id: number) => void; onAsk: () => void }) {
  const entries = [...store.entries].sort((a, b) => b.entryDate.localeCompare(a.entryDate));
  return (
    <>
      <Hero
        eyebrow={`${entries.length} Günlük Notu`}
        title={<>Bir not bırak, büyümeyi <em>hatırla</em></>}
        body="Hava, bakım, yeni filizler… küçük gözlemler yıllar içinde değerli bir hikâyeye dönüşür."
        actions={<><MintButton icon={Plus} onClick={onAdd}>Yeni Not</MintButton><RichButton icon={Sparkles} onClick={onAsk}>Oforge AI'ye sor</RichButton></>}
      />
      {entries.length ? (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md lg:gap-gutter-lg">
          {entries.map(e => (
            <Card key={e.id} className="gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-emerald-mid"><Leaf size={14} aria-hidden />{formatDate(e.entryDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
                <IconAction label="Notu sil" icon={Trash2} onClick={() => onDelete(e.id)} />
              </div>
              <h3 className="font-headline text-headline-sm text-ink-forest">{e.title}</h3>
              {e.plantName && <span className="inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-1 rounded-full bg-sage-card text-emerald-deep font-label text-label-sm"><Sprout size={13} aria-hidden />{e.plantName}</span>}
              <p className="font-body text-body-md text-ink-forest text-pretty whitespace-pre-line">{e.note}</p>
            </Card>
          ))}
        </section>
      ) : (
        <EmptyState icon={BookOpen} title="Hikâyen burada başlayacak" copy="Fidanını ne zaman ektiğini, nasıl büyüdüğünü ya da bugün fark ettiğin bir şeyi not et." action={<MintButton small icon={Plus} onClick={onAdd} className="!bg-emerald-deep !text-mint-text">İlk notu yaz</MintButton>} />
      )}
    </>
  );
}
