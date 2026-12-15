(()=>{
  const C=App.C;
  const DEFAULT_CLASSES=['3A','3D','4A','4E'];
  const MONTHS=['Ekim','Kasım','Aralık','Ocak','Şubat','Mart','Nisan'];
  const legacyCols=[C('sinif','SINIF'),C('ay','ÖDEME AYI'),C('ogr','KATILIMCI ÖĞRENCİ SAYISI','num'),C('top','TOPLANAN (TL)','money',1),C('okul','OKULA KALAN (TL)','money',1),C('acik','AÇIKLAMA')];
  const monthCols=[C('ay','AY'),C('ogr','KATILIMCI ÖĞRENCİ SAYISI','num',1),C('top','TOPLANAN (TL)','money',1),C('okul','OKULA KALAN (TL)','money',1),C('acik','AÇIKLAMA')];
  const monthSeed=()=>MONTHS.map(m=>[m,'','','','']);
  const classId=cls=>'kkm_'+String(cls).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
  const norm=s=>String(s??'').toLocaleLowerCase('tr-TR').replace(/[\s-]/g,'');
  App.defTable('kk',legacyCols,[['3A','Ekim','26','6.900,00','900,00','Ekim ayında başladı'],['3D','Ekim','24','7.200,00','1.200,00','Ekim ayında başladı'],['3A','Kasım','26','6.900,00','900,00',''],['4A','Kasım','22','6.600,00','600,00','Kasım ayında başlıyor'],['4E','Kasım','25','6.000,00','200,00','Kasım ayında başlıyor']]);
  App.defTable('kko',[C('tarih','TARİH'),C('tutar','MİKTAR','money',1),C('acik','AÇIKLAMA')],[['11.11.2026','12.000,00',"Eğitmen Akif Bey'e Ekim ayı ücreti ödendi"]]);
  DEFAULT_CLASSES.forEach(cls=>App.defTable(classId(cls),monthCols,monthSeed()));

  function classes(){return Store.get('kk_classes',DEFAULT_CLASSES).slice();}
  function ensureClass(cls){const id=classId(cls);if(!App.cfg[id])App.defTable(id,monthCols,monthSeed());return id;}
  function migrateLegacy(){
    if(Store.get('kk_layout_v2',false))return;
    const legacy=App.rows('kk').map(r=>r.slice());
    const list=[...new Set([...classes(),...legacy.map(r=>String(r[0]??'').trim()).filter(Boolean)])];
    list.forEach(ensureClass);
    for(const row of legacy){
      const cls=String(row[0]??'').trim();if(!cls)continue;
      const dest=App.rows(ensureClass(cls)),month=String(row[1]??'').trim();
      let target=dest.find(r=>norm(r[0])===norm(month)&&r.slice(1).every(v=>String(v??'').trim()===''));
      if(target){target[1]=row[2]??'';target[2]=row[3]??'';target[3]=row[4]??'';target[4]=row[5]??'';}
      else if(!dest.some(r=>norm(r[0])===norm(month)&&r.slice(1).every((v,i)=>String(v??'')===String([row[2],row[3],row[4],row[5]][i]??'')))){
        dest.push([month,row[2]??'',row[3]??'',row[4]??'',row[5]??'']);
      }
    }
    Store.cache().kk_classes=list;Store.save('kk_classes',{audit:false});
    list.forEach(cls=>Store.save(ensureClass(cls),{audit:false}));
    Store.cache().kk=[];Store.save('kk',{audit:false});
    Store.cache().kk_layout_v2=true;Store.save('kk_layout_v2',{audit:false});
  }
  function sumAll(key){return classes().reduce((n,cls)=>n+App.sum(ensureClass(cls),key),0);}
  Object.assign(App.fx,{
    kk_top:()=>sumAll('top'),
    kk_okul:()=>sumAll('okul'),
    kk_egit:()=>sumAll('top')-sumAll('okul'),
    kk_ode:()=>App.sum('kko','tutar'),
    kk_kalan:()=>sumAll('top')-sumAll('okul')-App.sum('kko','tutar'),
    ...Object.fromEntries(MONTHS.map((m,i)=>['kk_month_'+i,()=>classes().reduce((n,cls)=>n+App.rows(ensureClass(cls)).filter(r=>norm(r[0])===norm(m)).reduce((s,r)=>s+App.P(r[2]),0),0)]))
  });
  App.mods.karakalem=()=>{
    migrateLegacy();
    const cls=classes();
    return App.head('Karakalem ve Resim Eğitimi 2026-2027','karakalem','parasal')
      +`<div class="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">${App.stat('Toplanan','kk_top','bg-sky-50 border-sky-200 text-sky-800')}${App.stat('Okula Kalan','kk_okul','bg-amber-50 border-amber-200 text-amber-800')}${App.stat('Eğitmen Payı','kk_egit','bg-violet-50 border-violet-200 text-violet-800')}${App.stat('Eğitmene Ödenen','kk_ode','bg-rose-50 border-rose-200 text-rose-800')}${App.stat('Eğitmene Kalan','kk_kalan','bg-teal-50 border-teal-200')}</div>`
      +`<div class="mb-6"><h4 class="font-bold text-gray-800 mb-3 text-sm">Aylara Göre Toplanan</h4><div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">${MONTHS.map((m,i)=>`<div class="rounded-xl p-3 border bg-indigo-50 border-indigo-200"><p class="text-[11px] font-semibold text-indigo-700">${m} Toplanan</p><p class="text-lg font-bold mt-1" data-f="kk_month_${i}"></p></div>`).join('')}</div></div>`
      +cls.map(name=>App.box(`${name} Sınıfı — Aylık Ödeme Durumu`,App.tbl(ensureClass(name),'bg-yellow-200'))).join('')
      +App.box('Eğitmene Yapılan Ödemeler',App.tbl('kko','bg-gray-200'))
      +`<p class="mt-3 text-sm font-bold">Eğitmen payından kalan: <span data-f="kk_kalan"></span></p>`;
  };
})();
