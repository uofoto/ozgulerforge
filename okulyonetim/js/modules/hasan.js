(()=>{const C=App.C;
/* HASAN ÖZTİMUR ORTAK HARCAMALAR İÇİN OKULUMUZUN YAPTIĞI KATKI */
App.defTable('hz',[C('acik','HARCAMA AÇIKLAMASI'),C('tutar','HARCANAN MİKTAR (TL)','money',1),C('hesap','HARCAMA HESABI'),C('tarih','ÖDEME TARİHİ'),C('fatura','FATURA TARİHİ-TUTANAK NO'),C('oab','OAB KARAR NO')],
[]);
App.fx.hz_top=()=>App.sum('hz','tutar');
App.mods.hasan=()=>App.head('Hasan Öztimur Ortak Harcamaları','hasan','parasal')
+`<div class="ui-stats">${App.stat('Okulun Yaptığı Toplam Katkı','hz_top','bg-rose-50 border-rose-200 text-rose-800')}</div>`
+App.box('Hasan Öztimur Ortak Harcamalar İçin Okulumuzun Yaptığı Katkı',App.tbl('hz','bg-red-200'));})();
