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
App.homeHTML=()=>{
 const modules=new Map([...App.CARDS,...App.SPECIAL].map(item=>[item.id,item]));
 const groups=HOME_GROUPS.map(group=>({...group,items:group.modules.map(id=>modules.get(id)).filter(Boolean)}));
 const total=groups.reduce((n,g)=>n+g.items.filter(x=>App.mods[x.id]).length,0);
 const jumps=groups.map(g=>`<a class="ex-jump" href="#home-area-${g.id}"><span class="ex-jump-ic"><i class="fas fa-${g.icon}"></i></span><span>${g.title}</span><b>${g.items.length}</b></a>`).join('');
 const sections=groups.map((g,gi)=>`<section class="ex-module-section" id="home-area-${g.id}">
  <div class="ex-section-head"><div class="ex-section-symbol"><i class="fas fa-${g.icon}"></i></div><div><span class="ex-kicker">YÖNETİM ALANI 0${gi+1}</span><h3>${g.title}</h3><p>${g.desc}</p></div><span class="ex-count">${g.items.length} modül</span></div>
  <div class="ex-module-grid">${g.items.map((x,i)=>`<a ${href(x.id)} class="ex-module${App.mods[x.id]?'':' ex-disabled'}"><span class="ex-module-no">${String(i+1).padStart(2,'0')}</span><span class="ex-module-icon"><i class="fas fa-${x.i}"></i></span><span class="ex-module-body"><strong>${x.t}</strong><small>${x.d}</small></span><span class="ex-module-arrow"><i class="fas fa-arrow-up-right-from-square"></i></span></a>`).join('')}</div>
 </section>`).join('');
 const date=new Date().toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 return `<div class="ex-dashboard">
  <section class="ex-welcome">
   <div class="ex-welcome-copy"><span class="ex-overline"><i class="fas fa-grip"></i> MUSTAFA NECATİ İLKOKULU · YÖNETİM MERKEZİ</span><h1>İyi çalışmalar.</h1><p>Okulun günlük yönetim süreçleri, kurumsal kayıtları ve planlaması tek merkezde.</p><div class="ex-welcome-meta"><span><i class="far fa-calendar"></i> ${date}</span><span><i class="fas fa-circle"></i> Çevrimdışı kullanıma hazır</span></div></div>
   <div class="ex-welcome-art" aria-hidden="true"><div class="ex-art-ring"></div><div class="ex-art-monogram">MN</div><span class="ex-art-caption">MUSTAFA<br>NECATİ</span></div>
  </section>
  <section class="ex-overview">
   <div class="ex-overview-intro"><span class="ex-kicker">KONTROL MERKEZİ</span><h2>Yönetim özeti</h2><p>Günlük iş akışınız için hızlı erişim.</p></div>
   <div class="ex-overview-metrics">
    <a class="ex-metric" href="#/kadro"><span class="ex-metric-icon"><i class="fas fa-users"></i></span><span class="ex-metric-label">Personel yönetimi</span><strong>01</strong><small>Personel kayıtları</small></a>
    <a class="ex-metric" href="#/gorev"><span class="ex-metric-icon"><i class="fas fa-list-check"></i></span><span class="ex-metric-label">Görev ve takip</span><strong>02</strong><small>İş planlama merkezi</small></a>
    <a class="ex-metric" href="#/etkinlik"><span class="ex-metric-icon"><i class="fas fa-calendar-days"></i></span><span class="ex-metric-label">Etkinlik takvimi</span><strong>03</strong><small>Okul faaliyetleri</small></a>
    <a class="ex-metric" href="#/raporlar"><span class="ex-metric-icon"><i class="fas fa-chart-line"></i></span><span class="ex-metric-label">Raporlama</span><strong>04</strong><small>Kurumsal görünüm</small></a>
   </div>
  </section>
  <section class="ex-workspace">
   <div class="ex-workspace-heading"><div><span class="ex-kicker">MODÜL KATALOĞU</span><h2>Çalışma alanları</h2><p>İhtiyacınız olan yönetim alanına doğrudan geçin.</p></div><div class="ex-module-total"><strong>${total}</strong><span>aktif modül</span></div></div>
   <div class="ex-jump-grid">${jumps}</div>
   <div class="ex-sections">${sections}</div>
  </section>
  <section class="ex-backup"><div class="ex-backup-symbol"><i class="fas fa-shield-halved"></i></div><div class="ex-backup-copy"><span class="ex-kicker">VERİ GÜVENLİĞİ</span><h3>Kayıtlarınızı güvence altında tutun.</h3><p>Veriler bu cihazda saklanır. Düzenli yedek alarak kayıtlarınızı güvenle koruyun.</p></div><button type="button" data-backup-reminder><i class="fas fa-download"></i> Şimdi yedek al</button></section>
  <div class="ex-bottomline"><span>Mustafa Necati İlkokulu · Yönetim Bilgi Sistemi</span><span>Özenle tasarlandı · OForge</span></div>
 </div>`;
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
 const on=id=>c===id||(id==='aidat'&&c.startsWith('aidat_'))||(id==='servis'&&/^servis\d$/.test(c))||(id==='parasal'&&['halk','acik5','karakalem','hasan','album'].includes(c));
 const link=(id,t,i,h)=>`<a ${h} class="sidebar-link ex-nav-link ${on(id)?'active':''}" ${on(id)?'aria-current="page"':''}><span class="ex-nav-icon"><i class="fas fa-${i}"></i></span><span>${t}</span><i class="fas fa-chevron-right ex-nav-arrow"></i></a>`;
 document.getElementById('nav').innerHTML=`<div class="ex-nav-caption">ÇALIŞMA ALANLARI</div>`+link('home','Genel Bakış','grid-2','href="#/home"')+HOME_GROUPS.map((g,idx)=>`<div class="ex-nav-group"><span>${g.title}</span><small>${String(idx+1).padStart(2,'0')}</small></div>`+g.modules.map(id=>items.get(id)).filter(Boolean).map(x=>link(x.id,x.t,x.i,href(x.id))).join('')).join('');
};
