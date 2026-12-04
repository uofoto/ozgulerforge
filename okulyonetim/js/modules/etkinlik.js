(()=>{const C=App.C;
App.defTable('etk',[C('tarih','TARİH'),C('gosteri','GÖSTERİ'),C('sorumlu','SORUMLU'),C('tel','TELEFON'),C('acik','AÇIKLAMA'),C('gelir','OKUL KALAN GELİR (TL)','money',1),C('not','NOTLAR'),C('harcama','BU PARADAN YAPILAN HARCAMALAR')],[]);
App.fx.e_top=()=>App.sum('etk','gelir');
App.mods.etkinlik=()=>App.head('Etkinlik Takvimi','etk')+App.stat('Toplam Okul Kalan Gelir','e_top','bg-emerald-50 border-emerald-200 text-emerald-800 mb-6')+App.box('Etkinlik Listesi',App.tbl('etk'));
})();
