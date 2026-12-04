/* Temel personel rehberi. Hassas özlük/kimlik/sağlık verileri için tasarlanmamıştır. */
(()=>{
  const C=App.C;
  App.defTable('staff',[
    C('ad','ADI SOYADI'),C('gorev','GÖREV / UNVAN'),C('brans','BRANŞ / BİRİM'),C('durum','GÖREV DURUMU'),C('not','AÇIKLAMA')
  ],[]);
  App.mods.kadro=()=>App.head('Öğretmen ve Personel Listesi','kadro')+
    `<div class="bg-sky-50 border border-sky-100 rounded-xl p-3 mb-4 text-xs text-sky-800"><i class="fas fa-info-circle mr-1"></i>Bu alan temel personel listesi içindir. T.C. kimlik numarası, sağlık bilgisi, parola veya benzeri hassas verileri buraya kaydetmeyin.</div>`+
    `<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">${App.stat('Kayıtlı personel','staff_n','bg-sky-50 border-sky-200 text-sky-800')}${App.stat('Aktif personel','staff_active_n','bg-emerald-50 border-emerald-200 text-emerald-800')}${App.stat('Diğer durum','staff_other_n','bg-amber-50 border-amber-200 text-amber-800')}</div>`+
    App.box('Personel Kayıtları',App.tbl('staff','bg-sky-100'));
  App.fx.staff_n=()=>App.rows('staff').filter(r=>String(r[0]||'').trim()).length;
  App.fx.staff_active_n=()=>App.rows('staff').filter(r=>String(r[0]||'').trim()&&String(r[3]||'').toLocaleLowerCase('tr').includes('aktif')).length;
  App.fx.staff_other_n=()=>Math.max(0,App.fx.staff_n()-App.fx.staff_active_n());
})();
