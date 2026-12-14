const K=(id,t,d,i,c)=>({id,t,d,i,c});
App.CARDS=[
 K('izin','Öğretmen İzin Takip','İzin ve rapor kayıtları','user-check','bg-blue-100 text-blue-600'),
 K('gorev','Görev ve İş Takibi','Sorumlu, tarih ve öncelik takibi','tasks','bg-purple-100 text-purple-600'),
 K('projeler','Projeler','Ulusal, il, ilçe ve okul projeleri','project-diagram','bg-indigo-100 text-indigo-600'),
 K('etkinlik','Etkinlik Takvimi','Okul içi/dışı aktiviteler','calendar-check','bg-green-100 text-green-600'),
 K('ziyaret','Sınıf Ziyaretleri','Denetim ve rehberlik','door-open','bg-orange-100 text-orange-600'),
 K('parasal','Parasal İşler','Bütçe ve harcamalar','lira-sign','bg-emerald-100 text-emerald-600'),
 K('kadro','Öğretmen ve Personel','Temel personel listesi','user-tie','bg-rose-100 text-rose-600'),
 K('belgeler','Dijital Belge Arşivi','Resmî yazı, tutanak ve dosyalar','folder-open','bg-cyan-100 text-cyan-700'),
 K('sifre','Okul Şifreleri','E-okul, MEBBİS, DYS','unlock-alt','bg-slate-100 text-slate-600'),
 K('servis','Okul Servisi','Taşıma ve güzergahlar','bus','bg-cyan-100 text-cyan-600'),
 K('kurul','Kurul ve Komisyonlar','Toplantı, gündem ve karar kayıtları','gavel','bg-indigo-100 text-indigo-600'),
 K('raporlar','Raporlama','Yönetim ve faaliyet özeti','chart-bar','bg-violet-100 text-violet-600'),
 K('rehberlik','Okul Rehberlik','Rehberlik servis kayıtları','hand-holding-heart','bg-pink-100 text-pink-600'),
 K('oab','Okul Aile Birliği','Veli işbirliği','handshake','bg-amber-100 text-amber-600'),
 K('ihtiyac','İhtiyaçlı Öğrenciler','Sosyal yardım takip','graduation-cap','bg-teal-100 text-teal-600'),
 K('dagitim','Öğrenci Dağıtım Listeleri','Ayakkabı, kıyafet, kırtasiye ve diğer dağıtımlar','clipboard-list','bg-cyan-100 text-cyan-700'),
 K('ders-plan','Ders Planı','Haftalık ders çizelgesi, öğretmen ve sınıf planlaması','calendar-week','bg-emerald-100 text-emerald-700'),
 K('demirbas','Demirbaş ve Bakım','Envanter, bakım ve onarım takibi','toolbox','bg-orange-100 text-orange-600'),
 K('veri','Veri Yönetimi','Yedekleme, geri yükleme ve işlem geçmişi','database','bg-slate-100 text-slate-600')];
App.SPECIAL=[['calisma','İdarecilerin Yıllık Çalışma Programı','border-sky-400'],['ders','Branş Haftalık Ders Programı','border-emerald-400'],['nobet','Öğretmen Nöbet Çizelgesi','border-violet-400'],['bahce','Bahçe Planlaması (Beden Eğt.)','border-amber-400']];
const href=id=>App.mods[id]?`href="#/${id}"`:`href="#" data-soon="1"`;
App.homeHTML=()=>`<div class="mb-6 bg-sky-500 rounded-3xl p-8 shadow-lg"><h3 class="text-2xl font-bold text-white mb-2">Hoş Geldiniz, Sayın İdareci</h3><p class="text-sky-100 max-w-md">Tüm kayıt ve takiplerinizi buradan yönetebilirsiniz. Veriler cihazınızda saklanır, internet olmadan da çalışır.</p></div>
<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-7">${App.stat('Açık görev','task_open_n','bg-white border-sky-100 text-sky-800')}${App.stat('Bugün teslim','task_today_n','bg-white border-amber-100 text-amber-800')}${App.stat('Süresi geçmiş','task_late_n','bg-white border-rose-100 text-rose-800')}</div>
<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">${App.CARDS.map(c=>`<a ${href(c.id)} class="card-gradient border border-gray-100 p-5 rounded-2xl flex items-start space-x-4"><div class="w-12 h-12 ${c.c} rounded-xl flex items-center justify-center shrink-0"><i class="fas fa-${c.i} text-xl"></i></div><div><h4 class="font-bold text-gray-800 text-sm">${c.t}</h4><p class="text-xs text-gray-500 mt-1">${c.d}</p></div></a>`).join('')}</div>
<h3 class="text-lg font-bold text-gray-700 my-5"><i class="fas fa-star text-sky-500 mr-2"></i>Özel Planlama Modülleri</h3>
<div class="grid grid-cols-1 md:grid-cols-3 gap-6">${App.SPECIAL.map(s=>`<a ${href(s[0])} class="bg-white p-4 rounded-2xl border-l-4 ${s[2]} shadow-sm font-semibold text-gray-700 hover:bg-sky-50">${s[1]}</a>`).join('')}</div>`;
App.nav=()=>{const L=[['home','Ana Sayfa','th-large'],['gorev','Görev Takibi','tasks'],['projeler','Projeler','project-diagram'],['izin','Öğretmen İzin Takibi','user-check'],['ziyaret','Sınıf Ziyaretleri','door-open'],['nobet','Nöbet Çizelgesi','clipboard-check'],['ders','Ders Programı','calendar-week'],['kadro','Personel','user-tie'],['belgeler','Belge Arşivi','folder-open'],['kurul','Kurul ve Komisyonlar','gavel'],['raporlar','Raporlama','chart-bar'],['calisma','Yıllık Çalışma Programı','calendar-alt'],['rehberlik','Okul Rehberlik','hand-holding-heart'],['oab','Okul Aile Birliği','handshake'],['ihtiyac','Sosyal Destek Takibi','hands-helping'],['dagitim','Öğrenci Dağıtım Listeleri','clipboard-list'],['ders-plan','Ders Planı','calendar-week'],['etkinlik','Etkinlik Takvimi','calendar-check'],['parasal','Parasal İşler','lira-sign'],['servis','Okul Servisi','bus'],['demirbas','Demirbaş ve Bakım','toolbox'],['veri','Veri Yönetimi','database']];
 document.getElementById('nav').innerHTML=L.map(l=>`<a href="#/${l[0]}" class="sidebar-link flex items-center p-3 rounded-lg text-gray-500 ${App.cur===l[0]||(l[0]==='servis'&&/^servis\d$/.test(App.cur))||(l[0]==='parasal'&&['halk','acik5','karakalem','hasan','album'].includes(App.cur))?'active':''}"><i class="fas fa-${l[2]} w-6"></i><span>${l[1]}</span></a>`).join('')};
