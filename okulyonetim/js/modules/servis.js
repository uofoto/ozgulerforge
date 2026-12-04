(()=>{const C=App.C;
/* OKULA SERVİSLE GELEN ÖĞRENCİLER */
App.defTable('sv',[C('ad','SERVİSLE GELEN ÖĞRENCİ'),C('sinif','SINIFI'),C('mahalle','ÖĞRENCİNİN İKAMET ETTİĞİ MAHALLE'),C('tel','VELİ TEL')],
Array.from({length:30},()=>["","","",""]));
App.defTable('svk',[C('servis','SERVİS'),C('plaka','SERVİS PLAKASI'),C('kaptan','KAPTANIN ADI SOYADI'),C('tel','KAPTAN TELEFON')],[1,2,3,4].map(i=>['Servis-'+i,'','','']));
App.fx.sv_k=()=>App.rows('svk').filter(r=>String(r[2]||'').trim()).length;
App.fx.sv_n=()=>App.rows('sv').filter(r=>String(r[0]||'').trim()).length;
App.mods.servis=()=>App.head('Okul Servisi','servis')
+`<div class="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6 max-w-3xl">${App.stat('Servis / Kaptan Sayısı','sv_k','bg-sky-50 border-sky-200 text-sky-800')}${App.stat('Servisle Gelen Öğrenci Sayısı','sv_n','bg-cyan-50 border-cyan-200 text-cyan-800')}</div>`
+App.box('Servis Kaptanları',App.tbl('svk','bg-sky-200'))
+App.box('Okula Servisle Gelen Öğrenciler',App.tbl('sv','bg-yellow-200'));})();
