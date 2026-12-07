(()=>{const C=App.C;
const CLS=["3-B İsmail Doğan","4-B Mehmet Tırnaksız","4-C Onur Çelikkaya","4-F Hakan Alkılınç","4-E Fatma Özdemir","4-D Erkan Şeşen","3-C Serap Işık","3-E Nefise Ayhan"];
const AY=["Kasım","Aralık","Ocak","Şubat","Mart","Nisan"];
const KASIM=[
["Kasım","","20","6.000,00","2.000,00","4.000,00",""],
["Kasım","16","16","4.800,00","1.600,00","3.200,00","9600 TL toplandı. Diğer aylara eklenecek."],
["Kasım","19","16","4.800,00","","",""],
["Kasım","12","7","2.100,00","","",""],
["Kasım","25","24","7.200,00","2.400,00","4.800,00",""],
["Kasım","18","","","","",""],
["Kasım","14","13","3.900,00","1.300,00","2.600,00",""],
["Kasım","19","19","5.700,00","1.900,00","3.800,00",""]];
CLS.forEach((n,i)=>App.defTable('h'+i,[C('ay','AY'),C('ogr','TOPLAM ÖĞRENCİ SAYISI','num',1),C('say','ÖDEME YAPAN ÖĞRENCİ SAYISI','num',1),C('top','TOPLANAN MİKTAR (TL)','money',1),C('okul','OKUL PAYI (TL)','money',1),C('cal','ÇALIŞTIRICIYA VERİLECEK (TL)','money',1),C('acik','AÇIKLAMA')],AY.map((a,j)=>j===0?(KASIM[i]||[a,"","","","","",""]):[a,"","","","","",""])));
App.defTable('hpay',[C('ay','AY'),C('tutar','ÖDENEN TUTAR (TL)','money',1),C('acik','AÇIKLAMA')],AY.map(a=>[a,'','']));
App.defTable('hc',[C('tarih','TARİH'),C('tutar','MİKTAR','money',1),C('acik','AÇIKLAMA')]);
const HS=k=>CLS.reduce((a,_,i)=>a+App.sum('h'+i,k),0);
Object.assign(App.fx,{h_n:()=>HS('say'),h_top:()=>HS('top'),h_okul:()=>HS('okul'),h_cal:()=>HS('cal'),h_ode:()=>App.sum('hc','tutar')+App.sum('hpay','tutar'),h_kalan:()=>HS('cal')-App.sum('hc','tutar')-App.sum('hpay','tutar'),
...Object.fromEntries(AY.map((a,i)=>['h_pay_'+i,()=>App.rows('hpay').filter(r=>r[0]===a).reduce((n,r)=>n+App.P(r[1]),0)]))});
App.mods.halk=()=>App.head('Halk Oyunu 2026-2027 Takip Çizelgesi','halk','parasal')+`<div class="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">${App.stat('Ödeme Yapan Öğrenci','h_n','bg-sky-50 border-sky-200')}${App.stat('Toplanan','h_top','bg-emerald-50 border-emerald-200')}${App.stat('Okul Payı','h_okul','bg-amber-50 border-amber-200')}${App.stat('Çalıştırıcı Payı','h_cal','bg-violet-50 border-violet-200')}${App.stat('Çalıştırıcıya Ödenen','h_ode','bg-rose-50 border-rose-200')}</div>`+CLS.map((n,i)=>App.box(`${n} (300 ₺)`,App.tbl('h'+i,'bg-yellow-200'))).join('')+`<div class="mb-6"><h4 class="font-bold text-gray-800 mb-3 text-sm">Aylara Göre Çalıştırıcı Ödemeleri</h4><div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">${AY.map((a,i)=>`<div class="rounded-xl p-3 border bg-indigo-50 border-indigo-200"><p class="text-[11px] font-semibold text-indigo-700">${a} Ödemesi</p><p class="text-lg font-bold mt-1" data-f="h_pay_${i}"></p></div>`).join('')}</div>${App.box('Çalıştırıcıya Yapılan Aylık Ödemeler',App.tbl('hpay','bg-indigo-100'))}</div>`+App.box('Önceki Tarih Bazlı Ödeme Kayıtları',App.tbl('hc','bg-gray-200')+'<p class="mt-3 text-sm font-bold">Çalıştırıcı payından kalan: <span data-f="h_kalan"></span></p>');})();
