/* Tüm ek modüller — temiz mimari */
(() => {
  const mk = (id, title, fields, note) => {
    const KEY = id;
    const rows = () => App.store.rows(KEY);
    const save = r => App.store.saveRows(KEY, r);
    App.mods[id] = () => {
      const list = rows();
      const form = fields.map(f => `<label>${f.label}<input name="${f.name}" ${f.type||''} ${f.req?'required':''}></label>`).join('');
      const heads = fields.map(f => `<th>${f.label}</th>`).join('');
      const body = list.map((r,i) => `<tr>${fields.map(f => `<td>${App.esc(r[f.name]||'')}</td>`).join('')}<td><button class="btn err" data-del="${i}" data-mod="${id}">Sil</button></td></tr>`).join('');
      return `<div class="hd"><h2>${title}</h2></div>
        ${note?`<div class="note info"><i class="fas fa-info-circle"></i><span>${note}</span></div>`:''}
        <div class="card"><h3>Yeni Kayıt</h3><form class="form" id="${id}-form">${form}<div class="form-actions"><button class="btn pri" type="submit">Kaydet</button></div></form></div>
        <div class="card"><h3>Liste (${list.length})</h3>${list.length?`<table><thead><tr>${heads}<th></th></tr></thead><tbody>${body}</tbody></table>`:'<div class="empty"><i class="fas fa-inbox"></i><p>Kayıt yok.</p></div>'}</div>`;
    };
    document.addEventListener('submit', e => {
      if (e.target.id !== id+'-form') return;
      e.preventDefault();
      const f = new FormData(e.target), o = {};
      fields.forEach(x => o[x.name] = f.get(x.name));
      const r = rows(); r.push(o); save(r); App.toast('Kaydedildi'); App.render();
    });
  };
  mk('projeler', 'Projeler', [{name:'ad',label:'Proje Adı',req:1},{name:'tur',label:'Tür'},{name:'durum',label:'Durum'},{name:'tarih',label:'Tarih',type:'type="date"'}]);
  mk('ziyaret', 'Sınıf Ziyaretleri', [{name:'sinif',label:'Sınıf',req:1},{name:'tarih',label:'Tarih',type:'type="date"'},{name:'ogretmen',label:'Öğretmen'},{name:'not',label:'Not'}]);
  mk('belgeler', 'Dijital Belge Arşivi', [{name:'ad',label:'Belge Adı',req:1},{name:'tur',label:'Tür'},{name:'tarih',label:'Tarih',type:'type="date"'},{name:'not',label:'Açıklama'}]);
  mk('kurul', 'Kurul ve Komisyonlar', [{name:'ad',label:'Kurul Adı',req:1},{name:'tarih',label:'Toplantı Tarihi',type:'type="date"'},{name:'karar',label:'Karar'}]);
  mk('oab', 'Okul Aile Birliği', [{name:'ad',label:'Konu',req:1},{name:'tarih',label:'Tarih',type:'type="date"'},{name:'not',label:'Not'}]);
  mk('ihtiyac', 'İhtiyaçlı Öğrenciler', [{name:'ad',label:'Öğrenci',req:1},{name:'sinif',label:'Sınıf'},{name:'yardim',label:'Yardım Türü'},{name:'durum',label:'Durum'}], 'Hassas öğrenci verisi kaydetmeyin.');
  mk('demirbas', 'Demirbaş ve Bakım', [{name:'ad',label:'Eşya',req:1},{name:'adet',label:'Adet',type:'type="number"'},{name:'yer',label:'Konum'},{name:'durum',label:'Durum'}]);
  mk('calisma', 'Yıllık Çalışma Programı', [{name:'ad',label:'Faaliyet',req:1},{name:'tarih',label:'Tarih',type:'type="date"'},{name:'sorumlu',label:'Sorumlu'},{name:'durum',label:'Durum'}]);
  mk('nobet', 'Nöbet Çizelgesi', [{name:'tarih',label:'Tarih',type:'type="date"',req:1},{name:'alan',label:'Alan'},{name:'ogretmen',label:'Öğretmen'},{name:'zaman',label:'Zaman'}]);
  mk('servis', 'Okul Servisi', [{name:'servis',label:'Servis No',req:1},{name:'plaka',label:'Plaka'},{name:'kaptan',label:'Kaptan'},{name:'tel',label:'Telefon'}]);
  mk('halk', 'Halk Oyunu', [{name:'sinif',label:'Sınıf',req:1},{name:'ogrenci',label:'Öğrenci'},{name:'odeme',label:'Ödeme',type:'type="number"'}]);
  mk('karakalem', 'Karakalem ve Resim', [{name:'sinif',label:'Sınıf',req:1},{name:'ogrenci',label:'Öğrenci'},{name:'odeme',label:'Ödeme',type:'type="number"'}]);
  mk('hasan', 'Hasan Öztimur Harcamalar', [{name:'tarih',label:'Tarih',type:'type="date"'},{name:'aciklama',label:'Açıklama',req:1},{name:'tutar',label:'Tutar',type:'type="number"'}]);
  mk('album', 'Fotoğraf Albümü', [{name:'sinif',label:'Sınıf',req:1},{name:'adet',label:'Adet',type:'type="number"'},{name:'tutar',label:'Tutar',type:'type="number"'}]);
  mk('acik5', 'Açık Hesap-5', [{name:'tur',label:'Tür',req:1},{name:'tarih',label:'Tarih',type:'type="date"'},{name:'tutar',label:'Tutar',type:'type="number"'},{name:'aciklama',label:'Açıklama'}]);
  mk('temel-veriler', 'Temel Veriler', [{name:'alan',label:'Alan',req:1},{name:'deger',label:'Değer'}], 'Okul geneli sayılar.');
  mk('sifre', 'Okul Şifreleri', [{name:'sistem',label:'Sistem',req:1},{name:'kullanici',label:'Kullanıcı'},{name:'not',label:'Not'}], 'Şifreleri güvenli ortamda saklayın. Bu alan yalnızca hatırlatma içindir.');
  mk('parasal', 'Parasal İşler', [{name:'kaynak',label:'Kaynak',req:1},{name:'girdi',label:'Girdi',type:'type="number"'},{name:'cikti',label:'Çıktı',type:'type="number"'}]);
  mk('ders-plan', 'Ders Programı', [{name:'sinif',label:'Sınıf',req:1},{name:'gun',label:'Gün'},{name:'saat',label:'Saat'},{name:'ders',label:'Ders'},{name:'ogretmen',label:'Öğretmen'}]);
  mk('veri', 'Veri Yönetimi', [{name:'islem',label:'İşlem',req:1},{name:'tarih',label:'Tarih',type:'type="date"'},{name:'not',label:'Not'}], 'Yedekleme ve geri yükleme için mevcut yedek düğmelerini kullanın.');

  // Ortak silme
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-del][data-mod]'); if (!b) return;
    const mod = b.dataset.mod;
    if (location.hash !== '#/'+mod) return;
    if (!confirm('Silinsin mi?')) return;
    const r = App.store.rows(mod); r.splice(+b.dataset.del, 1); App.store.saveRows(mod, r); App.render();
  });
})();
