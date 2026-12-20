import { useEffect, useState } from "react";
import { Archive, ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Camera, ChevronRight, Circle, CloudSun, Flower2, Images, Leaf, LogOut, Plus, Sprout, TrendingUp, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin, loginErrorMessage } from "@/const";
import { trpc } from "@/lib/trpc";
import { GARDEN_TIME_ZONE } from "@shared/garden-date";
import { expenseLabels, formatCurrency, formatDate, greetingName, taskLabels, todayIso, type ExpenseCategory } from "@/lib/garden";
import GardenDialog, { type GardenDialogKind, type GardenFormValue } from "@/components/garden/GardenDialog";
import CalendarBoard from "@/components/garden/CalendarBoard";
import PhotoGallery from "@/components/garden/PhotoGallery";

const navItems = [
  { id: "overview", label: "Genel bakış", icon: Flower2 },
  { id: "journal", label: "Bahçe günlüğü", icon: BookOpen },
  { id: "expenses", label: "Harcamalar", icon: Wallet },
  { id: "photos", label: "Fotoğraflar", icon: Images },
  { id: "calendar", label: "Bakım takvimi", icon: CalendarDays },
] as const;
type PageKey = (typeof navItems)[number]["id"];
const heroImage = "/manus-storage/public/async-images/MM6el8t4m33WWZLV3KKUOU/image-1.webp";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

function WelcomeScreen() {
  const error = loginErrorMessage();
  return <main className="welcome-screen">
    <div className="welcome-photo" style={{ backgroundImage: `linear-gradient(90deg, rgba(22,54,41,.76), rgba(22,54,41,.12)), url("${heroImage}")` }} />
    <div className="welcome-card"><div className="brand-lockup"><img className="brand-logo" src="/images/bahcem-logo-v2.png" alt="Bahçem" /></div>
      <span className="eyebrow">BAHÇENİN KÜÇÜK DEFTERİ</span><h1>Her büyümenin<br /><em>bir hikâyesi var.</em></h1><p>Bakım notlarını, harcamalarını, fotoğraflarını ve sıradaki işleri tek bir sakin yerde tut.</p>
      {error && <div className="login-error">{error}</div>}
      <button className="button button-primary welcome-login" onClick={() => startLogin()}><Sprout size={18} /> Manus hesabınla devam et <ArrowRight size={17} /></button>
      <small>Bahçe kayıtların yalnızca hesabınla oturum açtığında görünür.</small>
    </div>
  </main>;
}

function EmptyState({ icon: Icon, title, copy, button, onClick }: { icon: typeof Leaf; title: string; copy: string; button?: string; onClick?: () => void }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={24} /></div><h3>{title}</h3><p>{copy}</p>{button && <button className="button button-outline" onClick={onClick}><Plus size={16} /> {button}</button>}</div>;
}

function LoadingPanel({ label = "Kayıtlar yükleniyor…" }: { label?: string }) {
  return <div className="panel loading-panel"><span className="loading-dot" />{label}</div>;
}

export default function Home() {
  const auth = useAuth();
  const [page, setPage] = useState<PageKey>("overview");
  const [dialog, setDialog] = useState<GardenDialogKind | null>(null);
  const [dialogDate, setDialogDate] = useState(todayIso());
  const [quickMenu, setQuickMenu] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const utils = trpc.useUtils();
  const enabled = auth.isAuthenticated;
  const overview = trpc.garden.overview.useQuery(undefined, { enabled, retry: 1 });
  const expenses = trpc.garden.expenses.useQuery(undefined, { enabled: enabled && page === "expenses" });
  const entries = trpc.garden.entries.useQuery(undefined, { enabled: enabled && page === "journal" });
  const tasks = trpc.garden.tasks.useQuery(undefined, { enabled: enabled && page === "calendar" });
  const photos = trpc.garden.photos.useQuery(undefined, { enabled: enabled && page === "photos" });
  const addExpense = trpc.garden.addExpense.useMutation();
  const deleteExpense = trpc.garden.removeExpense.useMutation();
  const addEntry = trpc.garden.addEntry.useMutation();
  const deleteEntry = trpc.garden.removeEntry.useMutation();
  const addTask = trpc.garden.addTask.useMutation();
  const completeTask = trpc.garden.setTaskCompleted.useMutation();
  const deleteTask = trpc.garden.removeTask.useMutation();
  const archivePhoto = trpc.garden.archivePhoto.useMutation();
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (auth.loading) return <main className="auth-loading"><img className="brand-logo" src="/images/bahcem-logo-v2.png" alt="" /><span>Bahçen hazırlanıyor…</span></main>;
  if (!auth.isAuthenticated) return <WelcomeScreen />;

  const title = navItems.find(item => item.id === page)?.label ?? "Genel bakış";
  const dateLabel = new Intl.DateTimeFormat("tr-TR", { timeZone: GARDEN_TIME_ZONE, weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const invalidateAll = async () => {
    await Promise.all([utils.garden.overview.invalidate(), utils.garden.expenses.invalidate(), utils.garden.entries.invalidate(), utils.garden.tasks.invalidate(), utils.garden.photos.invalidate()]);
  };
  const openDialog = (kind: GardenDialogKind, date = todayIso()) => { setDialogDate(date); setDialog(kind); setQuickMenu(false); };
  const finishMutation = async (message: string) => { await invalidateAll(); setDialog(null); toast.success(message); };
  const saveForm = (value: GardenFormValue) => {
    if (value.type === "expense") addExpense.mutate(value, { onSuccess: () => void finishMutation("Harcaman bahçe defterine eklendi."), onError: () => toast.error("Harcama kaydedilemedi. Tekrar deneyin.") });
    if (value.type === "entry") addEntry.mutate(value, { onSuccess: () => void finishMutation("Günlük notun kaydedildi."), onError: () => toast.error("Not kaydedilemedi. Tekrar deneyin.") });
    if (value.type === "task") addTask.mutate(value, { onSuccess: () => void finishMutation("Bakım işi takvime eklendi."), onError: () => toast.error("Bakım işi kaydedilemedi. Tekrar deneyin.") });
  };
  const remove = (kind: "expense" | "entry" | "task", id: number) => {
    if (!window.confirm("Bu kayıt kalıcı olarak silinsin mi?")) return;
    const onSuccess = () => { void invalidateAll(); toast.success("Kayıt silindi."); };
    const onError = () => toast.error("Kayıt silinemedi.");
    if (kind === "expense") deleteExpense.mutate({ id }, { onSuccess, onError });
    if (kind === "entry") deleteEntry.mutate({ id }, { onSuccess, onError });
    if (kind === "task") deleteTask.mutate({ id }, { onSuccess, onError });
  };
  const uploadPhoto = async (file: File, metadata: { caption: string; plantName: string; photoDate: string }) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) { toast.error("JPEG, PNG veya WebP fotoğraf seç."); return; }
    if (file.size > 8 * 1024 * 1024) { toast.error("Fotoğraf 8 MB sınırını aşamaz."); return; }
    setUploading(true);
    try {
      const response = await fetch("/api/garden/photos/upload", {
        method: "POST", credentials: "include", body: file,
        headers: { "Content-Type": file.type, "X-Photo-Date": metadata.photoDate, "X-Photo-Caption": metadata.caption, "X-Photo-Plant": metadata.plantName },
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Fotoğraf yüklenemedi.");
      await invalidateAll();
      toast.success("Fotoğrafın güvenli biçimde kaydedildi.");
      setPage("photos");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Fotoğraf yüklenemedi.");
    } finally { setUploading(false); }
  };
  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };
  const openTask = (date = todayIso()) => openDialog("task", date);

  const monthAmount = overview.data?.spentThisMonth ?? 0;
  const openTaskCount = overview.data?.openTaskCount ?? 0;
  const activePending = addExpense.isPending || addEntry.isPending || addTask.isPending;
  const headerHeading = page === "overview" ? `Günaydın, ${greetingName(auth.user?.name)}` : title;
  const headerSubtitle = page === "overview" ? "Bahçen bugün seni bekliyor." : page === "calendar" ? "Küçük işler, güzel bir bahçeye dönüşür." : page === "photos" ? "Gelişimini kare kare sakla." : page === "journal" ? "Her not, bahçenin hikâyesine yeni bir satır." : "Bahçe için yaptığın her emeği takip et.";

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand-lockup"><img className="brand-logo" src="/images/bahcem-logo-v2.png" alt="Bahçem" /></div>
      <div className="garden-switch"><div className="garden-switch-icon"><Sprout size={17} /></div><div><strong>Kişisel bahçem</strong><small>Benim bahçe defterim</small></div><ChevronRight size={15} /></div>
      <span className="nav-caption">BAHÇE ALANIN</span>
      <nav className="side-nav" aria-label="Ana gezinme">{navItems.map(item => <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => setPage(item.id)}><item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{page === item.id && <i />}</button>)}</nav>
      <div className="sidebar-grow"><div className="grow-orbit"><Sprout size={22} /></div><span className="eyebrow">HER GÜN BİRAZ DAHA</span><strong>Özenle büyür.</strong><p>Notlarını ve bakım işlerini biriktir, gelişimi zamanla gör.</p></div>
      <div className="sidebar-footer"><div className="account-avatar">{greetingName(auth.user?.name).slice(0, 1).toLocaleUpperCase("tr-TR")}</div><div className="account-copy"><strong>{auth.user?.name || "Bahçıvan"}</strong><small>Kişisel alan</small></div><button className="icon-button logout-button" title="Çıkış yap" aria-label="Çıkış yap" onClick={() => void auth.logout()}><LogOut size={17} /></button></div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div className="topbar-date"><span className="date-sun"><CloudSun size={17} /></span><span>{dateLabel}</span></div><div className="topbar-actions">{installPrompt && <button className="button button-install" onClick={() => void installApp()}>Uygulamayı yükle</button>}<button className="topbar-account" aria-label="Çıkış yap" onClick={() => void auth.logout()}><span className="account-avatar small-avatar">{greetingName(auth.user?.name).slice(0, 1).toLocaleUpperCase("tr-TR")}</span></button></div></header>
      <div className="page-content">
        <div className="page-heading"><div><span className="eyebrow">BAHÇEM · {title.toLocaleUpperCase("tr-TR")}</span><h1>{headerHeading}</h1><p>{headerSubtitle}</p></div><div className="heading-actions"><button className="button button-primary" onClick={() => setQuickMenu(value => !value)}><Plus size={17} /> Yeni kayıt</button>{quickMenu && <div className="quick-menu" role="menu"><button onClick={() => openDialog("entry")}><BookOpen size={16} /> Günlük notu</button><button onClick={() => openDialog("expense")}><Wallet size={16} /> Harcama</button><button onClick={() => openTask()}><CalendarDays size={16} /> Bakım işi</button><button onClick={() => { setPage("photos"); setQuickMenu(false); }}><Camera size={16} /> Fotoğraf</button></div>}</div></div>

        {page === "overview" && <>
          {overview.isLoading ? <LoadingPanel label="Bahçen gözden geçiriliyor…" /> : overview.error ? <div className="panel error-panel"><strong>Bahçe bilgileri açılamadı.</strong><p>Bağlantını kontrol edip yeniden deneyebilirsin.</p><button className="button button-outline" onClick={() => void overview.refetch()}>Yeniden dene</button></div> : <>
            <section className="hero-card" style={{ backgroundImage: `linear-gradient(90deg, rgba(18,48,35,.88) 0%, rgba(18,48,35,.52) 48%, rgba(18,48,35,.03) 100%), url("${heroImage}")` }}>
              <div className="hero-copy"><span className="hero-kicker"><span /> BAHÇE DEFTERİN AÇIK</span><h2>Biraz emek,<br /><em>bolca güzellik.</em></h2><p>Bahçendeki küçük değişimleri burada biriktir.</p><button className="hero-link" onClick={() => setPage("journal")}>Günlüğüne uğra <ArrowRight size={16} /></button></div>
              <div className="hero-note"><span className="hero-note-icon"><Sprout size={17} /></span><span>{openTaskCount === 0 ? "Bugün için planlı iş yok" : `${openTaskCount} bakım işi sırada`}</span></div>
            </section>
            <div className="stats-grid">
              <article className="stat-card"><div className="stat-top"><span className="stat-icon stat-icon-green"><Wallet size={18} /></span><span className="stat-label">BU AYKİ HARCAMA</span></div><strong>{formatCurrency(monthAmount)}</strong><small>Bahçen için bu ay</small><span className="stat-corner"><TrendingUp size={17} /></span></article>
              <article className="stat-card"><div className="stat-top"><span className="stat-icon stat-icon-sage"><CalendarDays size={18} /></span><span className="stat-label">SIRADAKİ İŞLER</span></div><strong>{openTaskCount}</strong><small>{overview.data?.overdueCount ? `${overview.data.overdueCount} gecikmiş iş` : "Planlı bakım görevi"}</small><span className="stat-corner"><ArrowUpRight size={17} /></span></article>
              <article className="stat-card"><div className="stat-top"><span className="stat-icon stat-icon-terracotta"><BookOpen size={18} /></span><span className="stat-label">GÜNLÜK NOTLARI</span></div><strong>{overview.data?.entryCount ?? 0}</strong><small>Biriken bahçe anısı</small><span className="stat-corner"><Leaf size={17} /></span></article>
              <article className="stat-card"><div className="stat-top"><span className="stat-icon stat-icon-blue"><Images size={18} /></span><span className="stat-label">GELİŞİM KARELERİ</span></div><strong>{overview.data?.photoCount ?? 0}</strong><small>Özel albümünde</small><span className="stat-corner"><Camera size={17} /></span></article>
            </div>
            <div className="overview-grid">
              <section className="panel overview-panel"><div className="panel-heading"><div><span className="eyebrow">BUGÜNLERDE</span><h2>Bahçende sırada</h2></div><button className="text-button" onClick={() => setPage("calendar")}>Takvime git <ArrowRight size={15} /></button></div>
                {overview.data?.upcoming.length ? <div className="mini-task-list">{overview.data.upcoming.map(task => <article className="mini-task" key={task.id}><span className={`mini-task-icon task-tone-${task.kind}`}><CalendarDays size={17} /></span><div className="mini-task-copy"><strong>{task.title}</strong><span>{taskLabels[task.kind]} · {formatDate(task.dueDate, { day: "numeric", month: "short" })}</span></div><button className="mini-check" aria-label="Görevi tamamlandı işaretle" onClick={() => completeTask.mutate({ id: task.id, completed: true }, { onSuccess: () => void invalidateAll(), onError: () => toast.error("Görev güncellenemedi.") })}><Circle size={19} /></button></article>)}</div> : <EmptyState icon={Sprout} title="Şimdilik sakin" copy="Takvimine bir bakım işi eklediğinde burada göreceksin." button="İş planla" onClick={() => openTask()} />}
              </section>
              <section className="panel overview-panel expense-overview"><div className="panel-heading"><div><span className="eyebrow">BAHÇE BÜTÇESİ</span><h2>Son harcamalar</h2></div><button className="text-button" onClick={() => setPage("expenses")}>Tümünü gör <ArrowRight size={15} /></button></div>
                {overview.data?.recentExpenses.length ? <div className="recent-expense-list">{overview.data.recentExpenses.map(item => <article className="recent-expense" key={item.id}><span className="expense-dot"><Leaf size={15} /></span><div><strong>{item.title}</strong><small>{expenseLabels[item.category as ExpenseCategory]} · {formatDate(item.expenseDate, { day: "numeric", month: "short" })}</small></div><b>{formatCurrency(item.amount)}</b></article>)}</div> : <EmptyState icon={Wallet} title="Harcamalar burada birikir" copy="Fide, toprak ve bahçe malzemelerini kolayca takip et." button="İlk harcamayı ekle" onClick={() => openDialog("expense")} />}
              </section>
            </div>
            <div className="overview-bottom-grid"><section className="journal-teaser"><div className="journal-teaser-leaf"><Leaf size={17} /></div><div><span className="eyebrow">BİR NOT BIRAK</span><strong>Bugün bahçende ne değişti?</strong><span>Küçük bir gözlem, yarının güzel hatırası.</span></div><button className="teaser-add" aria-label="Günlük notu ekle" onClick={() => openDialog("entry")}><Plus size={19} /></button></section><section className="photo-teaser"><div className="teaser-photo-icon"><Camera size={19} /></div><div><span className="eyebrow">GELİŞİMİ İZLE</span><strong>Bir kareyle sakla</strong><span>Bahçendeki değişimi fotoğraflarla biriktir.</span></div><button className="text-button" onClick={() => setPage("photos")}>Albümü aç <ArrowRight size={15} /></button></section></div>
          </>}
        </>}

        {page === "expenses" && <ExpensePage expenses={expenses.data ?? []} loading={expenses.isLoading} error={Boolean(expenses.error)} onAdd={() => openDialog("expense")} onDelete={id => remove("expense", id)} onRetry={() => void expenses.refetch()} />}
        {page === "journal" && <JournalPage entries={entries.data ?? []} loading={entries.isLoading} error={Boolean(entries.error)} onAdd={() => openDialog("entry")} onDelete={id => remove("entry", id)} onRetry={() => void entries.refetch()} />}
        {page === "calendar" && <>{tasks.error ? <div className="panel error-panel"><p>Takvim yüklenemedi.</p><button className="button button-outline" onClick={() => void tasks.refetch()}>Yeniden dene</button></div> : <CalendarBoard tasks={tasks.data ?? []} loading={tasks.isLoading} onAdd={date => openTask(date)} onToggle={task => completeTask.mutate({ id: task.id, completed: !task.completed }, { onSuccess: () => void invalidateAll(), onError: () => toast.error("Görev güncellenemedi.") })} onDelete={id => remove("task", id)} />}</>}
        {page === "photos" && <>{photos.error ? <div className="panel error-panel"><p>Fotoğraflar açılamadı.</p><button className="button button-outline" onClick={() => void photos.refetch()}>Yeniden dene</button></div> : <PhotoGallery photos={photos.data ?? []} loading={photos.isLoading} uploading={uploading} onUpload={(file, metadata) => void uploadPhoto(file, metadata)} onArchive={id => { if (window.confirm("Bu fotoğraf galerinden arşivlensin mi?")) archivePhoto.mutate({ id }, { onSuccess: () => { void invalidateAll(); toast.success("Fotoğraf arşivlendi."); }, onError: () => toast.error("Fotoğraf arşivlenemedi.") }); }} />}</>}
      </div>
    </main>
    <nav className="mobile-nav" aria-label="Mobil gezinme">{navItems.map((item, index) => <button key={item.id} className={`mobile-nav-item ${page === item.id ? "active" : ""} ${index === 2 ? "mobile-add-slot" : ""}`} onClick={() => index === 2 ? setQuickMenu(value => !value) : setPage(item.id)} aria-label={index === 2 ? "Yeni kayıt" : item.label}>{index === 2 ? <span className="mobile-add"><Plus size={22} /></span> : <><item.icon size={19} /><span>{item.label.split(" ")[0]}</span></>}</button>)}</nav>
    {quickMenu && <div className="mobile-quick-menu"><button onClick={() => openDialog("entry")}><BookOpen size={16} /> Günlük</button><button onClick={() => openDialog("expense")}><Wallet size={16} /> Harcama</button><button onClick={() => openTask()}><CalendarDays size={16} /> Bakım işi</button><button onClick={() => { setPage("photos"); setQuickMenu(false); }}><Camera size={16} /> Fotoğraf</button><button className="close-quick" onClick={() => setQuickMenu(false)}><X size={15} /> Kapat</button></div>}
    {dialog && <GardenDialog kind={dialog} defaultDate={dialogDate} pending={activePending} onClose={() => setDialog(null)} onSubmit={saveForm} />}
  </div>;
}

function ExpensePage({ expenses, loading, error, onAdd, onDelete, onRetry }: { expenses: Array<{ id: number; title: string; category: string; amount: string; expenseDate: string; note: string | null }>; loading: boolean; error: boolean; onAdd: () => void; onDelete: (id: number) => void; onRetry: () => void }) {
  const total = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const categoryTotals = expenses.reduce<Record<string, number>>((groups, item) => ({ ...groups, [item.category]: (groups[item.category] ?? 0) + Number(item.amount) }), {});
  const maxCategory = Math.max(1, ...Object.values(categoryTotals));
  const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  return <>
    <section className="expense-summary"><div><span className="eyebrow">BAHÇE BÜTÇESİ</span><h2>Emeklerinin kaydı</h2><p>Bahçene yaptığın harcamalar, tek bir yerde.</p></div><div className="expense-total"><small>KAYITLI TOPLAM</small><strong>{formatCurrency(total)}</strong><span>{expenses.length} harcama kaydı</span></div></section>
    <div className="expense-layout"><section className="panel expense-list-panel"><div className="panel-heading"><div><span className="eyebrow">HARCAMA DEFTERİ</span><h2>Tüm kayıtlar</h2></div><button className="button button-primary button-small" onClick={onAdd}><Plus size={16} /> Harcama ekle</button></div>
      {loading ? <LoadingPanel /> : error ? <div className="error-inline"><p>Harcamalar yüklenemedi.</p><button className="text-button" onClick={onRetry}>Yeniden dene</button></div> : expenses.length === 0 ? <EmptyState icon={Wallet} title="Henüz harcama yok" copy="Fidan, tohum, toprak veya alet alışverişini ekleyerek başlayabilirsin." button="İlk harcamayı ekle" onClick={onAdd} /> : <div className="expense-table">{expenses.map(item => <article className="expense-row" key={item.id}><span className="expense-row-icon"><Leaf size={16} /></span><div className="expense-row-main"><strong>{item.title}</strong><span>{expenseLabels[item.category as ExpenseCategory]}{item.note ? ` · ${item.note}` : ""}</span></div><time>{formatDate(item.expenseDate, { day: "numeric", month: "short", year: "numeric" })}</time><b>{formatCurrency(item.amount)}</b><button className="row-delete" aria-label={`${item.title} harcamasını sil`} onClick={() => onDelete(item.id)}><Archive size={15} /></button></article>)}</div>}
    </section><aside className="panel category-panel"><span className="eyebrow">HARCAMA DAĞILIMI</span><h2>Kategorilere göre</h2>{sortedCategories.length ? <div className="category-bars">{sortedCategories.map(([key, value], index) => <div className="category-bar-row" key={key}><div className="category-bar-label"><span>{expenseLabels[key as ExpenseCategory] ?? "Diğer"}</span><b>{formatCurrency(value)}</b></div><div className="bar-track"><i className={`bar-fill bar-tone-${index % 4}`} style={{ width: `${Math.max(7, value / maxCategory * 100)}%` }} /></div></div>)}</div> : <div className="category-empty"><div className="soft-plant"><Sprout size={26} /></div><p>Harcama ekledikçe dağılım burada görünür.</p></div>}<div className="budget-note"><TrendingUp size={16} /><span>Bahçene ayırdığın emeği ve bütçeyi birlikte takip et.</span></div></aside></div>
  </>;
}

function JournalPage({ entries, loading, error, onAdd, onDelete, onRetry }: { entries: Array<{ id: number; title: string; plantName: string | null; entryDate: string; note: string; createdAt: Date }>; loading: boolean; error: boolean; onAdd: () => void; onDelete: (id: number) => void; onRetry: () => void }) {
  return <>
    <section className="journal-banner"><div className="journal-banner-mark"><BookOpen size={23} /></div><div><span className="eyebrow">BAHÇE GÜNLÜĞÜ</span><h2>Bir not bırak,<br />büyümeyi hatırla.</h2><p>Hava, bakım, yeni filizler… küçük gözlemler yıllar içinde değerli bir hikâyeye dönüşür.</p></div><button className="button button-primary" onClick={onAdd}><Plus size={16} /> Yeni not</button></section>
    {loading ? <LoadingPanel label="Günlük notların yükleniyor…" /> : error ? <div className="panel error-panel"><p>Günlük açılamadı.</p><button className="button button-outline" onClick={onRetry}>Yeniden dene</button></div> : entries.length === 0 ? <section className="panel journal-empty"><EmptyState icon={BookOpen} title="Hikâyen burada başlayacak" copy="Fidanını ne zaman ektiğini, nasıl büyüdüğünü ya da bugün fark ettiğin bir şeyi not et." button="İlk notu yaz" onClick={onAdd} /></section> : <div className="journal-timeline">{entries.map((entry, index) => <article className="journal-entry" key={entry.id}><div className="timeline-rail"><span className="timeline-dot">{index === 0 ? <Leaf size={14} /> : <span />}</span></div><div className="panel journal-entry-card"><div className="journal-entry-top"><time>{formatDate(entry.entryDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time><button className="row-delete" aria-label="Günlük notunu sil" onClick={() => onDelete(entry.id)}><Archive size={15} /></button></div><h3>{entry.title}</h3>{entry.plantName && <span className="journal-plant"><Sprout size={14} /> {entry.plantName}</span>}<p>{entry.note}</p></div></article>)}</div>}
  </>;
}
