(()=>{const C=App.C;
/* 1.SINIFLAR SENE SONU ALBÜM ÇEKİMİ (ARALIK 2026) */
const SN=["1A","1B","1C","1D","1E","1F"];
App.defTable('fa',[C('sinif','SINIF'),C('birim','BİRİM FİYATI','money'),C('ogr','PARA GETİREN ÖĞRENCİ SAYISI','num',1),C('teslim','TESLİM EDİLEN TOPLAM (TL)','money',1),C('okul','OKULA KALAN (TL)','money',1),C('foto','FOTOĞRAFÇIYA VERİLECEK MİKTAR (TL)','money',1),C('acik','AÇIKLAMA')],
SN.map(s=>[s,"800,00","","","","",""]));
App.defTable('fah',[C('acik','ÖDENEN YER'),C('tarih','TARİH'),C('tutar','MİKTAR','money',1)]);
Object.assign(App.fx,{fa_n:()=>App.sum('fa','ogr'),fa_teslim:()=>App.sum('fa','teslim'),fa_okul:()=>App.sum('fa','okul'),fa_foto:()=>App.sum('fa','foto'),fa_harc:()=>App.sum('fah','tutar')});
App.mods.album=()=>App.head('Fotoğraf Albümü','album','parasal')
+`<div class="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">${App.stat('Para Getiren Öğrenci','fa_n','bg-sky-50 border-sky-200 text-sky-800')}${App.stat('Teslim Edilen Toplam','fa_teslim','bg-emerald-50 border-emerald-200 text-emerald-800')}${App.stat('Okula Kalan','fa_okul','bg-amber-50 border-amber-200 text-amber-800')}${App.stat('Fotoğrafçıya Verilecek','fa_foto','bg-violet-50 border-violet-200 text-violet-800')}${App.stat('Bu Paradan Yapılan Harcama','fa_harc','bg-rose-50 border-rose-200 text-rose-800')}</div>`
+App.box('1.Sınıflar Sene Sonu Albüm Çekimi (Aralık 2026)',App.tbl('fa','bg-yellow-200')+'<p class="mt-3 text-sm"><b>Fotoğrafçı:</b> Yeliz Hanım</p>')
+App.box('Bu Paradan Yapılan Harcamalar',App.tbl('fah','bg-red-200'));})();
