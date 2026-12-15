(()=>{const C=App.C;
App.defTable('etk',[C('tarih','TARİH'),C('gosteri','GÖSTERİ'),C('sorumlu','SORUMLU'),C('tel','TELEFON'),C('acik','AÇIKLAMA'),C('gelir','OKUL KALAN GELİR (TL)','money',1),C('not','NOTLAR'),C('harcama','BU PARADAN YAPILAN HARCAMALAR')],
[["21.10.2026","Oyun parkı","ADN Organizasyon","","200 (1/2)","51.700,00","",""],["5-6 Kasım","Hacıvat- Karagöz","Veysel bey","","120 (1/2)","25.720,00","",""],["Aralık","Tiyatro (Bir Arada)","Sedat Gözebe","5525584365","150 (1/2)","","2 gün önceden tanıtım yapılacak",""],["19.01.2026","3D Sinema","Ümit Pekmezci","5347819555","120 (1/2)","","1 önceden tanıtıma gelinecek","40 dk. Uygun.kontenjan açık"]]);
App.fx.e_top=()=>App.sum('etk','gelir');
App.mods.etkinlik=()=>App.head('2026-2027 Etkinlik Takvimi','etk')+App.stat('Toplam Okul Kalan Gelir','e_top','bg-emerald-50 border-emerald-200 text-emerald-800 mb-6')+App.box('Etkinlik Listesi',App.tbl('etk'));})();
