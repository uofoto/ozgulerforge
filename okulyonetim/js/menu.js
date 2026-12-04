const K=(id,t,d,i,c)=>({id,t,d,i,c});
App.CARDS=[
 K('izin','Öğretmen İzin Takip','İzin ve rapor kayıtları','user-check','bg-blue-100 text-blue-600'),
 K('gorev','Görev Dağılımları','Yıllık görevlendirmeler','users-cog','bg-purple-100 text-purple-600'),
 K('etkinlik','Etkinlik Takvimi','Okul içi/dışı aktiviteler','calendar-check','bg-green-100 text-green-600'),
 K('ziyaret','Sınıf Ziyaretleri','Denetim ve rehberlik','door-open','bg-orange-100 text-orange-600'),
 K('parasal','Parasal İşler','Bütçe ve harcamalar','lira-sign','bg-emerald-100 text-emerald-600'),
 K('kadro','Öğretmen Kadrosu','Personel özlük bilgileri','user-tie','bg-rose-100 text-rose-600'),
 K('sifre','Okul Şifreleri','E-okul, MEBBİS, DYS','unlock-alt','bg-slate-100 text-slate-600'),
 K('servis','Okul Servisi','Taşıma ve güzergahlar','bus','bg-cyan-100 text-cyan-600'),
 K('kurul','Kurul ve Komisyonlar','Karar tutanakları','gavel','bg-indigo-100 text-indigo-600'),
 K('rehberlik','Okul Rehberlik','Rehberlik servis kayıtları','hand-holding-heart','bg-pink-100 text-pink-600'),
 K('oab','Okul Aile Birliği','Veli işbirliği','handshake','bg-amber-100 text-amber-600'),
 K('ihtiyac','İhtiyaçlı Öğrenciler','Sosyal yardım takip','graduation-cap','bg-teal-100 text-teal-600'),
 K('dersdisi','Ders Dışı Eğitim','İYEP, Egzersiz, Destek Eğitim','chalkboard-teacher','bg-lime-100 text-lime-600'),
 K('projeler','Projeler','Okul proje takibi','project-diagram','bg-violet-100 text-violet-600'),
 K('sosyal','Sosyal Yardımlar','Koli, kırtasiye, giyim yardımları','gift','bg-fuchsia-100 text-fuchsia-600')];
App.SPECIAL=[['calisma','İdarecilerin Yıllık Çalışma Programı','border-sky-400'],['ders','Branş Haftalık Ders Programı','border-emerald-400'],['bahce','Bahçe Planlaması (Beden Eğt.)','border-amber-400']];
const href=id=>App.mods[id]?`href="#/${id}"`:`href="#" data-soon="1"`;
App.homeHTML=()=>`<div class="mb-8 bg-sky-500 rounded-3xl p-8 shadow-lg"><h3 class="text-2xl font-bold text-white mb-2">Hoş Geldiniz, Sayın İdareci</h3><p class="text-sky-100 max-w-md">Tüm kayıt ve takiplerinizi buradan yönetebilirsiniz. Veriler cihazınızda saklanır, internet olmadan da çalışır.</p></div>
<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">${App.CARDS.map(c=>`<a ${href(c.id)} class="card-gradient border border-gray-100 p-5 rounded-2xl flex items-start space-x-4"><div class="w-12 h-12 ${c.c} rounded-xl flex items-center justify-center shrink-0"><i class="fas fa-${c.i} text-xl"></i></div><div><h4 class="font-bold text-gray-800 text-sm pr-5">${App.name(c.id,c.t)}</h4><p class="text-xs text-gray-500 mt-1">${c.d}</p></div>${App.rn(c.id)}</a>`).join('')}</div>
<h3 class="text-lg font-bold text-gray-700 my-5"><i class="fas fa-star text-sky-500 mr-2"></i>Özel Planlama Modülleri</h3>
<div class="grid grid-cols-1 md:grid-cols-3 gap-6">${App.SPECIAL.map(s=>`<a ${href(s[0])} class="sp-card bg-white p-4 rounded-2xl border-l-4 ${s[2]} shadow-sm font-semibold text-gray-700 hover:bg-sky-50"><span class="pr-6">${App.name(s[0],s[1])}</span>${App.rn(s[0])}</a>`).join('')}</div>`;
App.nav=()=>{const L=[['home','Ana Sayfa','th-large'],['etkinlik','Etkinlik Takvimi','calendar-check'],['parasal','Parasal İşler','lira-sign'],['servis','Okul Servisi','bus']];
 document.getElementById('nav').innerHTML=L.map(l=>`<a href="#/${l[0]}" class="sidebar-link flex items-center p-3 rounded-lg text-gray-500 ${App.cur===l[0]||(l[0]==='servis'&&/^servis\d$/.test(App.cur))||(l[0]==='parasal'&&['halk','acik5','karakalem','hasan','album'].includes(App.cur))?'active':''}"><i class="fas fa-${l[2]} w-6"></i><span>${App.name(l[0],l[1])}</span></a>`).join('')};
