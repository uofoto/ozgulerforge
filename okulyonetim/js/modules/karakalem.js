(()=>{const C=App.C;
/* KARAKALEM ve RESİM EĞİTİMİ 2026-2027 — Karakalem sekmesindeki değerlerden */
App.defTable('kk',[C('sinif','SINIF'),C('ay','ÖDEME AYI'),C('ogr','KATILIMCI ÖĞRENCİ SAYISI','num'),C('top','TOPLANAN (TL)','money',1),C('okul','OKULA KALAN (TL)','money',1),C('acik','AÇIKLAMA')],
[["3A","Ekim","26","6.900,00","900,00","Ekim ayında başladı"],
 ["3D","Ekim","24","7.200,00","1.200,00","Ekim ayında başladı"],
 ["3A","Kasım","26","6.900,00","900,00",""],
 ["4A","Kasım","22","6.600,00","600,00","Kasım ayında başlıyor"],
 ["4E","Kasım","25","6.000,00","200,00","Kasım ayında başlıyor"]]);
App.defTable('kko',[C('tarih','TARİH'),C('tutar','MİKTAR','money',1),C('acik','AÇIKLAMA')],
[["11.11.2026","12.000,00","Eğitmen Akif Bey'e Ekim ayı ücreti ödendi"]]);
const ay=(m,k)=>App.rows('kk').reduce((a,r)=>r[1]===m?a+App.P(r[App.idx('kk',k)]):a,0);
Object.assign(App.fx,{
 kk_top:()=>App.sum('kk','top'),
 kk_okul:()=>App.sum('kk','okul'),
 kk_egit:()=>App.sum('kk','top')-App.sum('kk','okul'),
 kk_ode:()=>App.sum('kko','tutar'),
 kk_kalan:()=>App.sum('kk','top')-App.sum('kk','okul')-App.sum('kko','tutar'),
 kk_ekim:()=>ay('Ekim','top'),kk_kasim:()=>ay('Kasım','top')});
App.mods.karakalem=()=>App.head('Karakalem ve Resim Eğitimi 2026-2027','karakalem','parasal')
+`<div class="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">${App.stat('Toplanan','kk_top','bg-sky-50 border-sky-200 text-sky-800')}${App.stat('Okula Kalan','kk_okul','bg-amber-50 border-amber-200 text-amber-800')}${App.stat('Eğitmen Payı','kk_egit','bg-violet-50 border-violet-200 text-violet-800')}${App.stat('Eğitmene Ödenen','kk_ode','bg-rose-50 border-rose-200 text-rose-800')}${App.stat('Eğitmene Kalan','kk_kalan','bg-teal-50 border-teal-200')}</div>`
+App.box('Sınıf ve Ay Bazında Ödeme Durumu',App.tbl('kk','bg-yellow-200')+'<p class="mt-3 text-xs text-gray-500">Ekim toplanan: <b data-f="kk_ekim"></b> &nbsp;·&nbsp; Kasım toplanan: <b data-f="kk_kasim"></b></p>')
+App.box('Eğitmene Yapılan Ödemeler',App.tbl('kko','bg-gray-200'));})();
