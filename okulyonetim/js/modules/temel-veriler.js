(()=>{
 const KEY='mni_base_data';
 const DEFAULT={schoolYear:'2026-2027',studentsTotal:null,studentsGirls:null,studentsBoys:null,classesTotal:null,teachersTotal:null,cleaningStaff:null,administrativeStaff:null,supportStaff:null,otherStaff:null,updatedAt:''};
 const FIELDS=[
  ['studentsTotal','Toplam öğrenci sayısı','Öğrenci genel toplamı'],
  ['studentsGirls','Kız öğrenci sayısı','Kız öğrencilerin toplamı'],
  ['studentsBoys','Erkek öğrenci sayısı','Erkek öğrencilerin toplamı'],
  ['classesTotal','Sınıf / şube sayısı','Aktif sınıf ve şubelerin toplamı'],
  ['teachersTotal','Öğretmen sayısı','Görev yapan öğretmen sayısı'],
  ['cleaningStaff','Temizlik personeli sayısı','Okulda çalışan temizlik personeli'],
  ['administrativeStaff','İdari personel sayısı','Yönetim ve büro işlerinde çalışanlar'],
  ['supportStaff','Destek personeli sayısı','Güvenlik, yardımcı hizmetler vb.'],
  ['otherStaff','Diğer çalışan sayısı','Yukarıdaki gruplara dâhil olmayan çalışanlar']
 ];
 const parse=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(v);return Number.isSafeInteger(n)&&n>=0?n:null};
 const esc=App.esc;let idLogo;
 App.baseDataKey=KEY;
 App.baseData=()=>({...DEFAULT,...(Store.get(KEY,DEFAULT)||{})});
 App.baseNumber=key=>parse(App.baseData()[key])??0;
 App.basePercent=count=>{const n=parse(count),total=App.baseNumber('studentsTotal');return n===null||total<=0?null:n/total*100};
 const label=(key,title,desc,value)=>`<label class="base-field"><span>${title}</span><input type="number" min="0" step="1" inputmode="numeric" data-base-key="${key}" value="${value??''}" aria-label="${title}"><small>${desc}</small></label>`;
 const metrics=(d)=>[
	  ['Öğrenci',d.studentsTotal,'fa-user-graduate'],['Sınıf / şube',d.classesTotal,'fa-chalkboard'],['Öğretmen',d.teachersTotal,'fa-chalkboard-teacher'],['Çalışan personel',(['teachersTotal','cleaningStaff','administrativeStaff','supportStaff','otherStaff'].reduce((n,k)=>n+(parse(d[k])??0),0)||null),'fa-users']
 ].map(([name,value,icon])=>`<article class="base-metric"><span><i class="fas ${icon}"></i></span><div><small>${name}</small><strong>${value===null||value===undefined?'—':Number(value).toLocaleString('tr-TR')}</strong></div></article>`).join('');
 const genderHint=(d)=>{
  const total=parse(d.studentsTotal),girls=parse(d.studentsGirls),boys=parse(d.studentsBoys);
  if(total===null||girls===null||boys===null)return 'Kız ve erkek öğrenci sayılarını girerek toplamla karşılaştırabilirsiniz.';
  const sum=girls+boys;
  if(sum>total)return `Kız ve erkek öğrenci toplamı ${sum.toLocaleString('tr-TR')}; okul toplamını ${ (sum-total).toLocaleString('tr-TR') } kişi aşıyor.`;
  if(sum===total)return 'Kız ve erkek öğrenci toplamı genel öğrenci sayısıyla eşleşiyor.';
  return `Kız ve erkek öğrenci toplamı ${sum.toLocaleString('tr-TR')}; ${ (total-sum).toLocaleString('tr-TR') } öğrenci cinsiyet bilgisi henüz girilmemiş.`;
 };
 App.mods['temel-veriler']=()=>{
  const d=App.baseData(),SID=App.schoolId,sid=SID.get();idLogo=undefined;const updated=d.updatedAt?new Date(d.updatedAt).toLocaleString('tr-TR'):'Henüz kaydedilmedi';
  return App.head('TEMEL VERİLER','temel-veriler')+
   `<section class="base-intro"><span class="base-intro-icon"><i class="fas fa-school"></i></span><div><h3>Okulun ortak bilgi kaynağı</h3><p>Buraya girilen öğrenci, sınıf ve personel sayıları diğer modüller tarafından okunabilir. Değerler Kaydet düğmesine basılana kadar taslak olarak kalır.</p></div></section>`+
   `<div class="base-metrics">${metrics(d)}</div>`+
   `<section class="base-section" id="school-id-box"><div class="base-section-heading"><div><span class="base-eyebrow">OKUL KİMLİĞİ</span><h4>Okulun adı ve logosu</h4></div><span class="base-icon"><i class="fas fa-school"></i></span></div><div class="base-field-grid"><label class="base-field"><span>Okulun adı</span><input type="text" id="sid-name" maxlength="120" value="${esc(sid.name)}" placeholder="${esc(SID.DEF)}"><small>Ana sayfadaki mavi kartta, PDF ve çıktılarda bu ad kullanılır. Boş bırakırsanız varsayılan ad görünür.</small></label><div class="base-field"><span>Okul logosu</span><div style="display:flex;align-items:center;gap:12px"><img id="sid-prev" src="${esc(sid.logo||SID.DEFLOGO)}" alt="Okul logosu" style="width:64px;height:64px;object-fit:contain;border:1px solid #e2e8f0;border-radius:12px;background:#fff"><div style="display:flex;flex-direction:column;gap:6px"><input type="file" id="sid-file" accept="image/*" style="font-size:11px"><button type="button" class="base-cancel" data-sid-clear-logo style="align-self:flex-start">Logoyu varsayılana döndür</button></div></div><small>PNG, JPG veya SVG. Görsel otomatik küçültülür.</small></div></div><div class="base-save-row"><span id="sid-status">Değişiklikler Kaydet’e basınca uygulanır.</span><div><button type="button" class="base-save" data-sid-save><i class="fas fa-save"></i> Okul kimliğini kaydet</button></div></div></section>`+
   
   `<form id="school-base-form" class="base-form" novalidate>
    <section class="base-section"><div class="base-section-heading"><div><span class="base-eyebrow">OKUL PROFİLİ</span><h4>Eğitim-öğretim yılı</h4></div><span class="base-icon"><i class="fas fa-calendar-alt"></i></span></div><label class="base-field base-year-field"><span>Verilerin ait olduğu eğitim-öğretim yılı</span><input type="text" maxlength="24" data-base-year value="${esc(d.schoolYear||'2026-2027')}" required><small>Okulun sayısal profili kayıtlarla karışmasın diye güncel yılı belirtin.</small></label></section>
    <section class="base-section"><div class="base-section-heading"><div><span class="base-eyebrow">ÖĞRENCİLER VE SINIFLAR</span><h4>Öğrenci sayıları</h4></div><span class="base-icon"><i class="fas fa-user-graduate"></i></span></div><div class="base-field-grid">${FIELDS.slice(0,4).map(([k,t,desc])=>label(k,t,desc,d[k])).join('')}</div><p class="base-check" id="base-gender-hint">${genderHint(d)}</p></section>
    <section class="base-section"><div class="base-section-heading"><div><span class="base-eyebrow">ÇALIŞANLAR</span><h4>Personel sayıları</h4></div><span class="base-icon"><i class="fas fa-users"></i></span></div><div class="base-field-grid">${FIELDS.slice(4).map(([k,t,desc])=>label(k,t,desc,d[k])).join('')}</div></section>
    <div class="base-save-row"><span id="base-updated">Son kayıt: ${esc(updated)}</span><div><button type="button" class="base-cancel" data-base-cancel>Vazgeç</button><button type="submit" class="base-save"><i class="fas fa-save"></i> Kaydet</button></div></div>
    <p class="base-privacy"><i class="fas fa-info-circle"></i> Bu bilgiler bu cihazda saklanır ve uygulamanın JSON yedeğine dâhil edilir.</p>
   </form>`;
 };
 const readForm=form=>{
  const out={schoolYear:form.querySelector('[data-base-year]').value.trim(),updatedAt:new Date().toISOString()};
  const invalid=[];
  for(const [key] of FIELDS){const raw=form.querySelector(`[data-base-key="${key}"]`).value;out[key]=raw.trim()===''?null:parse(raw);if(raw.trim()!==''&&out[key]===null)invalid.push(key)}
  return {data:out,invalid};
 };
 document.addEventListener('input',e=>{
  if(!e.target.closest('#school-base-form'))return;
	  const form=e.target.closest('#school-base-form');
	  if(e.target.dataset.baseKey||e.target.hasAttribute('data-base-year')){
	   const {data:draft}=readForm(form);
	   const status=form.querySelector('#base-updated');if(status){status.textContent='Kaydedilmemiş değişiklikler var — Kaydet’e basın.';status.classList.add('base-unsaved')}
	   const hint=form.querySelector('#base-gender-hint');if(hint){hint.textContent=genderHint(draft);hint.classList.toggle('is-warning',draft.studentsTotal!==null&&draft.studentsGirls!==null&&draft.studentsBoys!==null&&draft.studentsGirls+draft.studentsBoys>draft.studentsTotal)}
  }
 });
 document.addEventListener('submit',e=>{
  if(e.target.id!=='school-base-form')return;e.preventDefault();
  const {data,invalid}=readForm(e.target);
  if(invalid.length){App.toast('Sayı alanlarına sıfır veya daha büyük tam sayı girin.');e.target.querySelector(`[data-base-key="${invalid[0]}"]`).focus();return}
  if(!data.schoolYear){App.toast('Eğitim-öğretim yılı boş bırakılamaz.');e.target.querySelector('[data-base-year]').focus();return}
  if(data.studentsTotal!==null&&data.studentsGirls!==null&&data.studentsBoys!==null&&data.studentsGirls+data.studentsBoys>data.studentsTotal){App.toast('Kız ve erkek öğrenci toplamı, genel öğrenci sayısını aşamaz.');return}
  Store.cache()[KEY]=data;Store.save(KEY);App.render();App.toast('Okulun temel verileri kaydedildi.');
 });
 document.addEventListener('change',e=>{
  if(e.target.id!=='sid-file'||!e.target.files[0])return;
  App.schoolId.shrink(e.target.files[0],u=>{idLogo=u;document.getElementById('sid-prev').src=u;const st=document.getElementById('sid-status');if(st)st.textContent='Kaydedilmemiş değişiklik var — kaydedin.'});
 });
 document.addEventListener('input',e=>{if(e.target.id==='sid-name'){const st=document.getElementById('sid-status');if(st)st.textContent='Kaydedilmemiş değişiklik var — kaydedin.'}});
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-sid-clear-logo]')){idLogo='';document.getElementById('sid-prev').src=App.schoolId.DEFLOGO;const st=document.getElementById('sid-status');if(st)st.textContent='Kaydedilmemiş değişiklik var — kaydedin.';return}
  if(e.target.closest('[data-sid-save]')){
   const name=document.getElementById('sid-name').value.trim(),cur=App.schoolId.get();
   App.schoolId.save(name,idLogo===undefined?cur.logo:idLogo);App.toast('Okul kimliği kaydedildi.');return}
  if(!e.target.closest('[data-base-cancel]'))return;
  App.render();App.toast('Kaydedilmemiş temel veri değişiklikleri iptal edildi.');
 });
})();
