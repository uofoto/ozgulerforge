(()=>{const C=App.C;
const CLS=['Sınıf 1','Sınıf 2','Sınıf 3','Sınıf 4','Sınıf 5','Sınıf 6','Sınıf 7','Sınıf 8'];
const AY=['Kasım','Aralık','Ocak','Şubat','Mart','Nisan'];
CLS.forEach((_,i)=>App.defTable('h'+i,[C('ay','AY'),C('ogr','TOPLAM ÖĞRENCİ SAYISI','num',1),C('say','ÖDEME YAPAN ÖĞRENCİ SAYISI','num',1),C('top','TOPLANAN MİKTAR (TL)','money',1),C('okul','OKUL PAYI (TL)','money',1),C('cal','ÇALIŞTIRICIYA VERİLECEK (TL)','money',1),C('acik','AÇIKLAMA')],AY.map(a=>[a,'','','','','',''])));
App.defTable('hc',[C('tarih','TARİH'),C('tutar','MİKTAR','money',1),C('acik','AÇIKLAMA')],[]);
const HS=k=>CLS.reduce((a,_,i)=>a+App.sum('h'+i,k),0);
Object.assign(App.fx,{h_n:()=>HS('say'),h_top:()=>HS('top'),h_okul:()=>HS('okul'),h_cal:()=>HS('cal'),h_ode:()=>App.sum('hc','tutar'),h_kalan:()=>HS('cal')-App.sum('hc','tutar')});
App.mods.halk=()=>App.head('Halk Oyunu Takip Çizelgesi','halk','parasal')+`<div class="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">${App.stat('Ödeme Yapan Öğrenci','h_n','bg-sky-50 border-sky-200')}${App.stat('Toplanan','h_top','bg-emerald-50 border-emerald-200')}${App.stat('Okul Payı','h_okul','bg-amber-50 border-amber-200')}${App.stat('Çalıştırıcı Payı','h_cal','bg-violet-50 border-violet-200')}${App.stat('Çalıştırıcıya Ödenen','h_ode','bg-rose-50 border-rose-200')}</div>`+CLS.map((n,i)=>App.box(n,App.tbl('h'+i,'bg-yellow-200'))).join('')+App.box('Çalıştırıcıya Yapılan Ödemeler',App.tbl('hc','bg-gray-200')+'<p class="mt-3 text-sm font-bold">Çalıştırıcı payından kalan: <span data-f="h_kalan"></span></p>');
})();
