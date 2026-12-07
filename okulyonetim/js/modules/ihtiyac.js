(()=>{const A=App,C=A.C;
/* İHTİYAÇLI ÖĞRENCİLER: tablodaki sütunlar (ad, sınıf, yaş, ayakkabı no, mont ölçüsü, diğer) + Durum ve Not */
const DURUM=['Bekliyor','Kısmen karşılandı','Karşılandı'];
A.defTable('ihy',[C('ad','ÖĞRENCİNİN ADI SOYADI'),C('sinif','SINIFI'),C('yas','YAŞI','num'),C('ayk','AYAKKABI NO'),C('mont','MONT (Ölçüsü)'),C('diger','DİĞER İHTİYAÇ'),A.ddO(C('durum','DURUM'),DURUM),A.ddTa(C('not','NOT'))],Array.from({length:25},()=>Array(8).fill('')));
const named=()=>A.rows('ihy').filter(r=>String(r[0]||'').trim());
const F=A.fx;
F.ih_n=()=>named().length;
F.ih_ok_n=()=>named().filter(r=>r[6]==='Karşılandı').length;
F.ih_bek_n=()=>named().filter(r=>r[6]!=='Karşılandı').length;
F.ih_ayk_n=()=>named().filter(r=>String(r[3]||'').trim()).length;
F.ih_mont_n=()=>named().filter(r=>String(r[4]||'').trim()).length;
const ST='bg-cyan-50 border-cyan-200 text-cyan-800';
A.mods.ihtiyac=()=>{A.ddFit();
 return A.head('İhtiyaçlı Öğrenci Bilgileri','ihy')
 +`<div class="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6 max-w-5xl">${A.stat('Toplam Öğrenci','ih_n',ST)+A.stat('Karşılanan','ih_ok_n','bg-emerald-50 border-emerald-200 text-emerald-800')+A.stat('Bekleyen','ih_bek_n','bg-amber-50 border-amber-200 text-amber-800')+A.stat('Ayakkabı İhtiyacı','ih_ayk_n',ST)+A.stat('Mont İhtiyacı','ih_mont_n',ST)}</div>`
 +A.box('İhtiyaçlı Öğrenci Listesi',`<div class="flex justify-end mb-2"><button type="button" data-table-import="ihy" class="table-import-btn"><i class="fas fa-file-import"></i> Word / Excel tablosu aktar</button></div>`+A.ddT('ihy','bg-gray-200')+A.ddAdd('ihy')+'<p class="text-[11px] text-gray-400 mt-2">Ayakkabı ve mont sayıları, ilgili sütunu dolu olan öğrencilere göre hesaplanır. Durum boşsa "Bekliyor" sayılır.</p>')};
})();
