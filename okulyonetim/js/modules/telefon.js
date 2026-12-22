/* Önemli Telefonlar: okul yöneticisinin hızlı ulaşacağı usta, firma, kurum ve acil numaralar. Tek dokunuşla arama / WhatsApp / kopyalama. */
(()=>{
 const A=App,esc=A.esc,KEY='mni_phones';
 const CATS=[
  ['Tesisat (Su)','faucet','#0ea5e9'],['Elektrik','bolt','#f59e0b'],['Kalorifer / Doğalgaz','fire','#ef4444'],['Cam / Kapı / Pencere','border-all','#06b6d4'],
  ['Boya / Tadilat','paint-roller','#a855f7'],['Temizlik','broom','#10b981'],['Güvenlik / Alarm / Kamera','video','#475569'],['Asansör','arrows-alt-v','#64748b'],
  ['Bilgisayar / Ağ','laptop','#6366f1'],['Yangın / Söndürme','fire-extinguisher','#dc2626'],['Servis / Ulaşım','bus','#0891b2'],['Resmî Kurum','landmark','#0f766e'],
  ['Acil / Sağlık','ambulance','#e11d48'],['Diğer','phone-alt','#64748b']];
 const catInfo=c=>CATS.find(x=>x[0]===c)||CATS[CATS.length-1];
 const EMERGENCY=[['112','Acil Çağrı'],['155','Polis İmdat'],['156','Jandarma İmdat'],['183','Sosyal Destek']];
 const rows=()=>Store.get(KEY,[]);
 const uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2);
 const norm=s=>String(s??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^a-z0-9]/g,'');
 const digits=p=>String(p||'').replace(/[^\d+]/g,'');
 const pretty=p=>{const d=digits(p);if(/^0\d{10}$/.test(d))return `${d.slice(0,4)} ${d.slice(4,7)} ${d.slice(7,9)} ${d.slice(9)}`;if(/^\+90\d{10}$/.test(d))return `+90 ${d.slice(3,6)} ${d.slice(6,9)} ${d.slice(9,11)} ${d.slice(11)}`;return String(p||'').trim()};
 const wa=p=>{let d=digits(p).replace(/^\+/,'');if(/^0?5\d{9}$/.test(d))d='90'+d.replace(/^0/,'');else if(/^905\d{9}$/.test(d)){}else return '';return 'https://wa.me/'+d};
 const catMatch=s=>{const n=norm(s);if(!n)return 'Diğer';const hit=CATS.find(c=>norm(c[0])===n)||CATS.find(c=>norm(c[0]).includes(n)||(n.length>=4&&n.includes(norm(c[0]).slice(0,5))))||CATS.find(c=>c[0].split(/[\/(]/).some(w=>{w=norm(w);return w.length>=4&&(n.includes(w)||w.includes(n))}));return hit?hit[0]:'Diğer'};
 let q='',cat='';

 if(!document.getElementById('ph-css')){const s=document.createElement('style');s.id='ph-css';s.textContent=`
 .ph-sec{background:#fff;border:1px solid #e5e7eb;border-radius:1rem;padding:1.1rem;margin-bottom:1.1rem;box-shadow:0 1px 2px #0f172a0d}
 .ph-emg{display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:1.1rem}.ph-emg a{display:flex;align-items:center;gap:.55rem;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;border-radius:.8rem;padding:.5rem .85rem;text-decoration:none;font-size:.78rem}
 .ph-emg b{font-size:1.1rem;font-weight:800}.ph-emg small{display:block;font-size:.66rem;opacity:.85}
 .ph-bar{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin-bottom:.8rem}.ph-bar input[type=search]{flex:1;min-width:13rem;max-width:26rem;border:1px solid #cbd5e1;border-radius:.6rem;padding:.55rem .75rem;font-size:.85rem}
 .ph-chips{display:flex;flex-wrap:wrap;gap:.35rem;margin-bottom:1rem}.ph-chip{border:1px solid #e2e8f0;background:#fff;color:#475569;border-radius:99px;padding:.3rem .7rem;font-size:.72rem;font-weight:600;cursor:pointer}
 .ph-chip.on{background:#0f172a;color:#fff;border-color:#0f172a}.ph-chip small{opacity:.7;margin-left:.2rem}
 .ph-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(17.5rem,1fr));gap:.8rem}
 .ph-card{background:#fff;border:1px solid #e5e7eb;border-radius:1rem;padding:.9rem;display:flex;flex-direction:column;gap:.55rem;box-shadow:0 1px 2px #0f172a0d}
 .ph-top{display:flex;gap:.65rem;align-items:flex-start}.ph-ic{width:2.4rem;height:2.4rem;border-radius:.7rem;display:flex;align-items:center;justify-content:center;color:#fff;flex:none}
 .ph-name{font-weight:800;color:#0f172a;font-size:.92rem;line-height:1.25;word-break:break-word}.ph-cat{font-size:.68rem;color:#64748b}
 .ph-num{display:flex;align-items:center;gap:.4rem;flex-wrap:wrap}.ph-call{display:inline-flex;align-items:center;gap:.4rem;background:#059669;color:#fff;border-radius:.6rem;padding:.45rem .75rem;font-weight:700;font-size:.85rem;text-decoration:none}
 .ph-call.s{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0}.ph-mini{border:1px solid #e2e8f0;background:#fff;color:#475569;border-radius:.5rem;padding:.4rem .5rem;font-size:.75rem;cursor:pointer;text-decoration:none}
 .ph-mini:hover{background:#f1f5f9}.ph-note{font-size:.74rem;color:#64748b;line-height:1.45;white-space:pre-line}.ph-foot{display:flex;gap:.3rem;justify-content:flex-end;margin-top:auto}
 .ph-star{color:#cbd5e1}.ph-star.on{color:#f59e0b}
 .ph-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.7rem}.ph-f label{display:grid;gap:.25rem;font-size:.72rem;font-weight:700;color:#475569}
 .ph-f input,.ph-f select,.ph-f textarea{border:1px solid #cbd5e1;border-radius:.6rem;padding:.5rem .65rem;font-size:.85rem;font-weight:400;color:#0f172a;width:100%;background:#fff}.ph-f .wide{grid-column:1/-1}
 .ph-btn{display:inline-flex;align-items:center;gap:.4rem;border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:.6rem;padding:.5rem .85rem;font-size:.78rem;font-weight:600;cursor:pointer}.ph-btn.p{background:#0284c7;border-color:#0284c7;color:#fff}
 .ph-empty{text-align:center;color:#94a3b8;padding:2rem 1rem;font-size:.85rem;grid-column:1/-1}
 `;document.head.appendChild(s)}

 const form=x=>`<form id="ph-form" class="ph-f" autocomplete="off"><input type="hidden" name="id" value="${esc(x?.id||'')}">
  <label>Ad / Firma<input name="name" required maxlength="100" placeholder="Örn. Ahmet Usta (Tesisatçı)" value="${esc(x?.name||'')}"></label>
  <label>Kategori<select name="cat">${CATS.map(c=>`<option${(x?.cat||'Tesisat (Su)')===c[0]?' selected':''}>${esc(c[0])}</option>`).join('')}</select></label>
  <label>Telefon<input name="phone" required maxlength="40" inputmode="tel" placeholder="05xx xxx xx xx" value="${esc(x?.phone||'')}"></label>
  <label>İkinci telefon (isteğe bağlı)<input name="phone2" maxlength="40" inputmode="tel" value="${esc(x?.phone2||'')}"></label>
  <label class="wide">Açıklama / adres / çalışma saati<textarea name="note" rows="2" maxlength="400" placeholder="Hangi iş için aranır, ne zaman ulaşılır…">${esc(x?.note||'')}</textarea></label>
  <div class="wide" style="display:flex;gap:.5rem;justify-content:flex-end"><button type="button" class="ph-btn" data-ph-cancel>Vazgeç</button><button type="submit" class="ph-btn p"><i class="fas fa-save"></i> Kaydet</button></div></form>`;
 let editing=null,formOpen=false;

 A.fx.ph_n=()=>rows().length;A.fx.ph_fav_n=()=>rows().filter(x=>x.fav).length;
 A.mods.telefon=()=>{
  const all=rows(),k=norm(q);
  const list=all.filter(x=>(!cat||x.cat===cat)&&(!k||norm([x.name,x.cat,x.phone,x.phone2,x.note].join(' ')).includes(k)))
   .sort((a,b)=>(b.fav?1:0)-(a.fav?1:0)||a.name.localeCompare(b.name,'tr'));
  const counts=new Map();all.forEach(x=>counts.set(x.cat,(counts.get(x.cat)||0)+1));
  const cards=list.map(x=>{const [,ic,col]=catInfo(x.cat),w=wa(x.phone);
   return `<article class="ph-card"><div class="ph-top"><div class="ph-ic" style="background:${col}"><i class="fas fa-${ic}"></i></div><div style="flex:1;min-width:0"><div class="ph-name">${esc(x.name)}</div><div class="ph-cat">${esc(x.cat)}</div></div>
    <button class="ph-mini ph-star${x.fav?' on':''}" data-ph-fav="${esc(x.id)}" title="${x.fav?'Favoriden çıkar':'Favoriye ekle'}" aria-label="Favori"><i class="fas fa-star"></i></button></div>
    <div class="ph-num"><a class="ph-call" href="tel:${esc(digits(x.phone))}"><i class="fas fa-phone-alt"></i> ${esc(pretty(x.phone))}</a>${w?`<a class="ph-mini" href="${esc(w)}" target="_blank" rel="noopener noreferrer" title="WhatsApp ile yaz" aria-label="WhatsApp"><i class="fab fa-whatsapp"></i></a>`:''}<button class="ph-mini" data-ph-copy="${esc(x.phone)}" title="Numarayı kopyala" aria-label="Kopyala"><i class="far fa-copy"></i></button></div>
    ${x.phone2?`<div class="ph-num"><a class="ph-call s" href="tel:${esc(digits(x.phone2))}"><i class="fas fa-phone-alt"></i> ${esc(pretty(x.phone2))}</a><button class="ph-mini" data-ph-copy="${esc(x.phone2)}" title="Kopyala" aria-label="Kopyala"><i class="far fa-copy"></i></button></div>`:''}
    ${x.note?`<div class="ph-note">${esc(x.note)}</div>`:''}
    <div class="ph-foot"><button class="ph-mini" data-ph-edit="${esc(x.id)}" aria-label="Düzenle"><i class="fas fa-pen"></i></button><button class="ph-mini" style="color:#be123c" data-ph-del="${esc(x.id)}" aria-label="Sil"><i class="fas fa-trash"></i></button></div></article>`}).join('');
  return A.head('Önemli Telefonlar','telefon')+
   `<div class="ph-emg">${EMERGENCY.map(([n,t])=>`<a href="tel:${n}"><i class="fas fa-phone-alt"></i><span><b>${n}</b><small>${esc(t)}</small></span></a>`).join('')}</div>`+
   `<div class="ui-stats">${A.stat('Kayıtlı numara','ph_n','bg-sky-50 border-sky-200 text-sky-800')}${A.stat('Favori','ph_fav_n','bg-amber-50 border-amber-200 text-amber-800')}</div>`+
   `<section class="ph-sec"${formOpen?'':' hidden'} id="ph-formbox"><h4 style="font-weight:800;color:#0f172a;margin-bottom:.7rem">${editing?'Kaydı düzenle':'Yeni numara ekle'}</h4>${form(editing)}</section>`+
   `<div class="ph-bar"><input type="search" id="ph-q" placeholder="İsim, kategori, numara veya not ara…" value="${esc(q)}" aria-label="Telefon ara"><button class="ph-btn p" data-ph-add><i class="fas fa-plus"></i> Yeni numara</button></div>`+
   `<div class="ph-chips"><button class="ph-chip${cat?'':' on'}" data-ph-cat="">Tümü<small>${all.length}</small></button>${CATS.filter(c=>counts.has(c[0])).map(c=>`<button class="ph-chip${cat===c[0]?' on':''}" data-ph-cat="${esc(c[0])}">${esc(c[0])}<small>${counts.get(c[0])}</small></button>`).join('')}</div>`+
   `<div class="ph-grid">${cards||`<div class="ph-empty">${all.length?'Aramaya uyan kayıt yok.':'Henüz numara eklenmedi. “Yeni numara” ile ekleyin veya Excel / Word tablosunu (Ad · Kategori · Telefon · İkinci telefon · Not) kopyalayıp bu sayfada Ctrl+V yapın.'}</div>`}</div>`;
 };

 document.addEventListener('submit',e=>{if(e.target.getAttribute('id')!=='ph-form')return;e.preventDefault();const f=e.target.elements,name=f.name.value.trim(),phone=f.phone.value.trim();
  if(!name||digits(phone).replace('+','').length<3){A.toast('Ad ve geçerli bir telefon numarası girin');return}
  const rec={id:f.id.value||uid(),name,cat:f.cat.value,phone,phone2:f.phone2.value.trim(),note:f.note.value.trim()};const a=rows(),i=a.findIndex(x=>x.id===rec.id);
  if(i>=0){rec.fav=a[i].fav;a[i]=rec}else{if(a.some(x=>digits(x.phone)===digits(phone)&&x.name.toLocaleLowerCase('tr')===name.toLocaleLowerCase('tr'))){A.toast('Bu kişi / numara zaten kayıtlı');return}a.push(rec)}
  Store.save(KEY);editing=null;formOpen=false;A.render();A.toast('Numara kaydedildi')});
 document.addEventListener('input',e=>{if(e.target.id!=='ph-q')return;q=e.target.value;const p=e.target.selectionStart;A.render();const n=document.getElementById('ph-q');if(n){n.focus();try{n.setSelectionRange(p,p)}catch(_){}}});
 document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-ph-add],[data-ph-edit],[data-ph-del],[data-ph-fav],[data-ph-copy],[data-ph-cat],[data-ph-cancel]');if(!t||A.cur!=='telefon')return;const d=t.dataset;
  if('phAdd' in d){editing=null;formOpen=true;A.render();document.getElementById('ph-formbox')?.scrollIntoView?.({block:'center'});return}
  if('phCancel' in d){editing=null;formOpen=false;A.render();return}
  if('phEdit' in d){editing=rows().find(x=>x.id===d.phEdit)||null;formOpen=!!editing;A.render();document.getElementById('ph-formbox')?.scrollIntoView?.({block:'center'});return}
  if('phDel' in d){const x=rows().find(y=>y.id===d.phDel);if(x&&confirm(`“${x.name}” kaydı silinsin mi?`)){const a=rows();a.splice(a.indexOf(x),1);Store.save(KEY);A.render();A.toast('Kayıt silindi')}return}
  if('phFav' in d){const x=rows().find(y=>y.id===d.phFav);if(x){x.fav=!x.fav;Store.save(KEY);A.render()}return}
  if('phCat' in d){cat=d.phCat;A.render();return}
  if('phCopy' in d){try{await navigator.clipboard.writeText(d.phCopy);A.toast('Numara kopyalandı')}catch(_){A.toast('Kopyalanamadı')}}
 });

 /* Excel / Word tablosundan toplu ekleme: Ad · Kategori · Telefon · İkinci telefon · Not */
 document.addEventListener('paste',e=>{
  if(A.cur!=='telefon')return;const el=e.target;if(el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable))return;
  const text=(e.clipboardData||window.clipboardData).getData('text').replace(/[\r\n]+$/,'');if(!/[\t\n\r]/.test(text))return;e.preventDefault();
  let data=A.parseTSV(text).map(r=>r.map(c=>String(c??'').trim())).filter(r=>r.some(Boolean));if(!data.length)return;
  const h=data[0].map(norm),f=(...k)=>h.findIndex(x=>k.some(y=>x===y||x.includes(y)));
  let m={name:f('adfirma','firma','adsoyad','isim','ad'),cat:f('kategori','tur','alan'),phone:f('telefon','tel','numara','gsm'),note:f('not','aciklama','adres')};
  if(m.phone>=0&&m.name>=0){data.shift();const p2=h.findIndex((x,i)=>i!==m.phone&&/telefon|tel|gsm|numara/.test(x));m.phone2=p2}else m={name:0,cat:1,phone:2,phone2:3,note:4};
  const a=rows();let added=0,skipped=0;
  data.forEach(r=>{const name=r[m.name]||'',phone=r[m.phone]||'';if(!name||digits(phone).replace('+','').length<3){skipped++;return}
   if(a.some(x=>digits(x.phone)===digits(phone)&&x.name.toLocaleLowerCase('tr')===name.toLocaleLowerCase('tr'))){skipped++;return}
   a.push({id:uid(),name,cat:catMatch(r[m.cat]),phone,phone2:m.phone2>=0?r[m.phone2]||'':'',note:m.note>=0?r[m.note]||'':''});added++});
  if(!added){A.toast('Eklenebilir satır bulunamadı (ad ve telefon gerekli).');return}
  Store.save(KEY);A.render();A.toast(`${added} numara eklendi${skipped?`, ${skipped} satır atlandı`:''}.`)});
})();
