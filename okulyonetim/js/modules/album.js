(()=>{const C=App.C;
/* Sene sonu albüm çekimi; sınıflar okul verisinden gelir. */
const SN=OKUL.siniflar.album;
App.defTable('fa',[C('sinif','SINIF'),C('birim','BİRİM FİYATI','money'),C('ogr','PARA GETİREN ÖĞRENCİ SAYISI','num',1),C('teslim','TESLİM EDİLEN TOPLAM (TL)','money',1),C('okul','OKULA KALAN (TL)','money',1),C('foto','FOTOĞRAFÇIYA VERİLECEK MİKTAR (TL)','money',1),C('acik','AÇIKLAMA')],
SN.map(s=>[s,"","","","","",""]));
App.defTable('fah',[C('acik','ÖDENEN YER'),C('tarih','TARİH'),C('tutar','MİKTAR','money',1)]);
Object.assign(App.fx,{fa_n:()=>App.sum('fa','ogr'),fa_teslim:()=>App.sum('fa','teslim'),fa_okul:()=>App.sum('fa','okul'),fa_foto:()=>App.sum('fa','foto'),fa_harc:()=>App.sum('fah','tutar')});
App.mods.album=()=>App.head('Fotoğraf Albümü','album','parasal')
+`<div class="ui-stats">${App.stat('Para Getiren Öğrenci','fa_n','bg-sky-50 border-sky-200 text-sky-800')}${App.stat('Teslim Edilen Toplam','fa_teslim','bg-emerald-50 border-emerald-200 text-emerald-800')}${App.stat('Okula Kalan','fa_okul','bg-amber-50 border-amber-200 text-amber-800')}${App.stat('Fotoğrafçıya Verilecek','fa_foto','bg-violet-50 border-violet-200 text-violet-800')}${App.stat('Bu Paradan Yapılan Harcama','fa_harc','bg-rose-50 border-rose-200 text-rose-800')}</div>`
+App.box('Sene Sonu Albüm Çekimi',App.tbl('fa','bg-yellow-200')+`<p class="mt-3 text-sm">${App.esc(App.kalem.not('album'))}</p>`)
+App.box('Bu Paradan Yapılan Harcamalar',App.tbl('fah','bg-red-200'));})();
