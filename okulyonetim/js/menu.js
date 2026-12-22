const K=(id,t,d,i,c)=>({id,t,d,i,c});
App.CARDS=[
 K('izin','Öğretmen İzin Takip','İzin ve rapor kayıtları','user-check','bg-blue-100 text-blue-600'),
 K('gorev','Görev ve İş Takibi','Sorumlu, tarih ve öncelik takibi','tasks','bg-purple-100 text-purple-600'),
 K('projeler','Projeler','Ulusal, il, ilçe ve okul projeleri','project-diagram','bg-indigo-100 text-indigo-600'),
 K('etkinlik','Etkinlik Takvimi','Okul içi/dışı aktiviteler','calendar-check','bg-green-100 text-green-600'),
 K('ziyaret','Sınıf Ziyaretleri','Denetim ve rehberlik','door-open','bg-orange-100 text-orange-600'),
	 K('parasal','Parasal İşler','Bütçe ve harcamalar','lira-sign','bg-emerald-100 text-emerald-600'),
	 K('aidat','Aidat-Bağış','Okul Aile Birliği bağış takibi','hand-holding-usd','bg-lime-100 text-lime-700'),
 K('kadro','Öğretmen ve Personel','Temel personel listesi','user-tie','bg-rose-100 text-rose-600'),
	 K('temel-veriler','TEMEL VERİLER','Okulun öğrenci, sınıf ve personel sayıları','school','bg-sky-100 text-sky-700'),
	 K('belgeler','Dijital Belge Arşivi','Resmî yazı, tutanak ve dosyalar','folder-open','bg-cyan-100 text-cyan-700'),
 K('sifre','Okul Şifreleri','E-okul, MEBBİS, DYS','unlock-alt','bg-slate-100 text-slate-600'),
 K('kayit','Kayıt Bölgeleri','Mahalle, sokak ve bina bazlı kayıt alanı','map-marked-alt','bg-teal-100 text-teal-600'),
 K('servis','Okul Servisi','Taşıma ve güzergahlar','bus','bg-cyan-100 text-cyan-600'),
 K('kurul','Kurul ve Komisyonlar','Toplantı, gündem ve karar kayıtları','gavel','bg-indigo-100 text-indigo-600'),
 K('raporlar','Raporlama','Yönetim ve faaliyet özeti','chart-bar','bg-violet-100 text-violet-600'),
 K('rehberlik','Okul Rehberlik','Rehberlik servis kayıtları','hand-holding-heart','bg-pink-100 text-pink-600'),
 K('oab','Okul Aile Birliği','Veli işbirliği','handshake','bg-amber-100 text-amber-600'),
 K('ihtiyac','İhtiyaçlı Öğrenciler','Sosyal yardım takip','graduation-cap','bg-teal-100 text-teal-600'),
 K('ders-plan','Ders Programı','Haftalık çizelge, öğretmen ve sınıf planlaması','calendar-week','bg-sky-100 text-sky-700'),
 K('demirbas','Demirbaş ve Bakım','Envanter, bakım ve onarım takibi','toolbox','bg-orange-100 text-orange-600'),
 K('veri','Veri Yönetimi','Yedekleme, geri yükleme ve işlem geçmişi','database','bg-slate-100 text-slate-600'),
 K('arsiv','Arşiv','Kapatılan eğitim yılları ve eski kayıtlar','box-archive','bg-slate-100 text-slate-600')];
App.SPECIAL=[
 {id:'calisma',t:'Yıllık Çalışma Programı',d:'İdarenin yıllık iş ve etkinlik takvimi',i:'calendar-alt',c:'bg-sky-100 text-sky-700'},
 {id:'nobet',t:'Nöbet Çizelgesi',d:'Öğretmen görev ve nöbet planı',i:'clipboard-check',c:'bg-violet-100 text-violet-700'},
 {id:'telefon',t:'Önemli Telefonlar',d:'Tesisatçı, camcı, tamirci, kurum ve acil numaralar',i:'phone-alt',c:'bg-rose-100 text-rose-700'},
 {id:'bahce',t:'Bahçe Planlaması',d:'Beden eğitimi ve bahçe kullanım planı',i:'seedling',c:'bg-amber-100 text-amber-700'}];
const href=id=>App.mods[id]?`href="#/${id}"`:`href="#" data-soon="1"`;
const HOME_GROUPS=[
 {id:'personel',title:'Personel',desc:'Öğretmen kadrosu, görevleri ve haftalık planı',icon:'user-tie',accent:'personel',modules:['kadro','izin','nobet','ders-plan']},
 {id:'ogrenci',title:'Öğrenci',desc:'Öğrenci yaşamı, rehberlik ve günlük destek süreçleri',icon:'graduation-cap',accent:'ogrenci',modules:['ziyaret','rehberlik','ihtiyac','servis','kayit']},
 {id:'idari',title:'İdari İşler',desc:'Okulun işleyişi, planlaması, belgeleri ve koordinasyonu',icon:'landmark',accent:'idari',modules:['gorev','projeler','etkinlik','belgeler','sifre','kurul','raporlar','calisma','oab','telefon','bahce']},
 {id:'mali',title:'Mali ve Kaynaklar',desc:'Bütçe, harcamalar, envanter ve bakım',icon:'wallet',accent:'mali',modules:['parasal','aidat','demirbas']},
	 {id:'sistem',title:'Sistem Araçları',desc:'Okul profili, uygulama verileri, yedekleme ve kayıt yönetimi',icon:'sliders-h',accent:'sistem',modules:['temel-veriler','arsiv','veri']}
];
App.HOME_GROUPS=HOME_GROUPS;
App.homeHTML=()=>{
 const modules=new Map([...App.CARDS,...App.SPECIAL].map(item=>[item.id,item]));
 const groups=HOME_GROUPS.map(group=>({...group,items:group.modules.map(id=>modules.get(id)).filter(Boolean)}));
 const jumpButtons=groups.map(group=>`<button type="button" class="home-jump" data-home-jump="home-group-${group.id}"><span class="home-jump-icon"><i class="fas fa-${group.icon}"></i></span><span>${group.title}</span><small>${group.items.length}</small></button>`).join('');
 const groupSections=groups.map(group=>`<section id="home-group-${group.id}" class="home-category" data-accent="${group.accent}">
   <div class="home-category-heading"><span class="home-category-icon"><i class="fas fa-${group.icon}"></i></span><div class="home-category-copy"><h4>${group.title}</h4><p>${group.desc}</p></div><span class="home-category-count">${group.items.length} modül</span></div>
   <div class="home-module-grid">${group.items.map(item=>`<a ${href(item.id)} class="home-module-card${App.mods[item.id]?'':' is-soon'}"><span class="home-module-icon ${item.c}"><i class="fas fa-${item.i}"></i></span><span class="home-module-copy"><strong>${item.t}</strong><small>${item.d}</small></span><span class="home-module-arrow"><i class="fas fa-arrow-right"></i></span></a>`).join('')}</div>
  </section>`).join('');
 return `<section class="home-hero"><div class="home-hero-top"><span class="home-eyebrow"><i class="fas fa-sparkles"></i> OKUL YÖNETİM MERKEZİ</span>${(()=>{const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),nm=esc((window.App&&App.schoolName&&App.schoolName())||'Mustafa Necati İlkokulu');return `<span class="home-school-name"><span>${nm}</span><a class="home-school-edit" href="#/temel-veriler" title="Okul adını değiştir" aria-label="Okul adını değiştir"><i class="fas fa-pen"></i></a></span>`})()}</div><div class="home-hero-copy"><h3>Okulunuz için<br><span>her şey bir arada.</span></h3><p>Günlük işleri düzenleyin, süreçleri takip edin ve ihtiyaç duyduğunuz modüle kolayca ulaşın.</p><button type="button" class="home-hero-button" data-home-jump="home-group-personel">Modülleri keşfet <i class="fas fa-arrow-down"></i></button></div><div class="home-hero-aside"><div class="home-date-card"><span class="home-date-icon"><i class="far fa-calendar-alt"></i></span><span><small>BUGÜN</small><strong>${new Date().toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'})}</strong></span></div><div class="home-task-stats"><article><span>Açık görev</span><strong data-f="task_open_n">0</strong><i class="fas fa-list-check"></i></article><article><span>Bugün teslim</span><strong data-f="task_today_n">0</strong><i class="fas fa-flag-checkered"></i></article><article><span>Süresi geçmiş</span><strong data-f="task_late_n">0</strong><i class="fas fa-clock"></i></article></div></div><span class="home-hero-orb" aria-hidden="true"></span></section>
 <section class="home-backup-reminder" role="note" aria-labelledby="home-backup-title"><div class="home-backup-icon" aria-hidden="true"><i class="fas fa-exclamation-triangle"></i></div><div class="home-backup-copy"><span class="home-backup-eyebrow">ÖNEMLİ HATIRLATMA</span><h3 id="home-backup-title">Uygulamayı kapatmadan önce verilerinizi yedekleyin</h3><p>Kayıtlarınız bu cihazın tarayıcısında saklanır. Cihaz veya tarayıcı verileri değişirse kayıp yaşamamak için düzenli yedek alın.</p></div><button type="button" class="home-backup-button" data-backup-reminder><i class="fas fa-download" aria-hidden="true"></i> VERİLERİ YEDEKLE</button></section>
 <section class="home-discovery"><div><span class="home-section-eyebrow">HIZLI ERİŞİM</span><h3>Hangi alanda çalışacaksınız?</h3></div><div class="home-jump-list">${jumpButtons}</div></section>
 <!--home-dashboard-slot-->
 <div class="home-groups">${groupSections}</div>
 <p class="home-footnote"><i class="fas fa-shield-alt"></i> Verileriniz bu cihazda saklanır; uygulama çevrimdışı da çalışır.</p>`;
};
document.addEventListener('click',event=>{
 const backupButton=event.target.closest('[data-backup-reminder]');
 if(backupButton){if(App.createBackup)App.createBackup().catch(error=>App.toast(error?.message||'Yedek oluşturulamadı'));else App.toast('Yedek modülü yüklenemedi');return}
 const button=event.target.closest('[data-home-jump]');
 if(button){
  const target=document.getElementById(button.dataset.homeJump);
  if(target)target.scrollIntoView({behavior:'smooth',block:'start'});
 }
});
App.nav=()=>{
 const items=new Map([...App.CARDS,...App.SPECIAL].map(x=>[x.id,x])),c=App.cur||'';
 const on=id=>c===id||(id==='aidat'&&c.startsWith('aidat_'))||(id==='servis'&&/^servis\d$/.test(c))||(id==='parasal'&&(['halk','acik5','karakalem','hasan','album'].includes(c)||c.startsWith('kalem_')));
 const link=(id,t,i,h)=>`<a ${h} class="sidebar-link flex items-center p-3 rounded-lg text-gray-500 ${on(id)?'active':''}"><i class="fas fa-${i} w-6"></i><span>${t}</span></a>`;
 document.getElementById('nav').innerHTML=link('home','Ana Sayfa','th-large','href="#/home"')+HOME_GROUPS.map(g=>`<div class="nav-cat" data-accent="${g.accent}"><p class="ui-nav-group"><i class="fas fa-${g.icon}" aria-hidden="true"></i><span>${g.title}</span></p>`+g.modules.map(id=>items.get(id)).filter(Boolean).map(x=>link(x.id,x.t,x.i,href(x.id))).join('')+'</div>').join('');
};
