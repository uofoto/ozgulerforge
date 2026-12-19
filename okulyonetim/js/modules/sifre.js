/* Okul Şifreleri: ana parolayla AES-256-GCM ile şifrelenen kasa.
   Kayıtlar yalnızca şifreli (ct) olarak saklanır ve JSON yedeğine de şifreli girer; ana parola hiçbir yerde tutulmaz.
   Ana parola kaybedilirse kayıtlar geri getirilemez. */
(()=>{
 const A=App,esc=A.esc,KEY='mni_vault',ITER=250000,IDLE=5*60*1000,SHOW_MS=15000,CLIP_MS=30000;
 const te=new TextEncoder(),td=new TextDecoder();
 const b64=buf=>{const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
 const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const supported=()=>!!(window.crypto&&crypto.subtle)&&window.isSecureContext!==false;
 const uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2);
 let ck=null,items=null,idle=null,q='',err='',shown=new Map();
 const vault=()=>{const v=Store.get(KEY,{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{}};
 const has=()=>!!vault().ct;
 const derive=async(pw,salt,iter)=>{const km=await crypto.subtle.importKey('raw',te.encode(pw),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:iter,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])};
 const seal=async()=>{const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},ck,te.encode(JSON.stringify({v:1,items})));
  const v=vault();v.iv=b64(iv);v.ct=b64(ct);v.updated=new Date().toISOString();Store.cache()[KEY]=v;Store.save(KEY)};
 const lock=(render=true)=>{ck=null;items=null;q='';err='';shown.forEach(t=>clearTimeout(t));shown.clear();clearTimeout(idle);idle=null;if(render&&A.cur==='sifre')A.render()};
 const touch=()=>{if(!ck)return;clearTimeout(idle);idle=setTimeout(()=>{lock();A.toast('Kasa hareketsizlik nedeniyle kilitlendi.')},IDLE)};
 ['click','keydown','input','touchstart'].forEach(n=>document.addEventListener(n,touch,{passive:true}));
 const r0=A.render;A.render=function(){if(ck&&A.cur!=='sifre')lock(false);return r0.apply(this,arguments)};

 const strength=p=>{let s=0;if(p.length>=8)s++;if(p.length>=12)s++;if(/[a-zçğıöşü]/.test(p)&&/[A-ZÇĞİÖŞÜ]/.test(p))s++;if(/\d/.test(p))s++;if(/[^A-Za-z0-9çğıöşüÇĞİÖŞÜ]/.test(p))s++;
  return s<=2?['Zayıf','#dc2626']:s<=3?['Orta','#d97706']:['Güçlü','#059669']};
 const gen=(n=14)=>{const set='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!?#$%*+-=',lim=256-256%set.length;let out='';
  while(out.length<n){const b=crypto.getRandomValues(new Uint8Array(n*2));for(const x of b){if(x<lim&&out.length<n)out+=set[x%set.length]}}return out};
 const safeUrl=u=>{u=String(u||'').trim();if(!u)return '';if(!/^[a-z][a-z0-9+.-]*:/i.test(u))u='https://'+u;try{const x=new URL(u);return /^https?:$/.test(x.protocol)?x.href:''}catch(_){return ''}};
 const host=u=>{try{return new URL(u).host.replace(/^www\./,'')}catch(_){return u}};
 const norm=s=>String(s??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^a-z0-9]/g,'');

 if(!document.getElementById('vx-css')){const s=document.createElement('style');s.id='vx-css';s.textContent=`
 .vx-card{background:#fff;border:1px solid #e5e7eb;border-radius:1rem;padding:1.25rem;margin-bottom:1.1rem;box-shadow:0 1px 2px #0f172a0d}
 .vx-lock{max-width:30rem;margin:1.5rem auto}.vx-lock h4{font-weight:800;font-size:1.05rem;color:#0f172a;margin-bottom:.35rem}.vx-lock p{font-size:.8rem;color:#64748b;margin-bottom:.9rem;line-height:1.5}
 .vx-f{display:grid;gap:.75rem}.vx-f label{display:grid;gap:.25rem;font-size:.72rem;font-weight:700;color:#475569}
 .vx-f input,.vx-f textarea,.vx-f select{border:1px solid #cbd5e1;border-radius:.6rem;padding:.55rem .7rem;font-size:.85rem;font-weight:400;color:#0f172a;background:#fff;width:100%}
 .vx-f input:focus,.vx-f textarea:focus{outline:2px solid #0ea5e9;outline-offset:-1px}
 .vx-btn{display:inline-flex;align-items:center;gap:.4rem;border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:.6rem;padding:.5rem .8rem;font-size:.78rem;font-weight:600;cursor:pointer}
 .vx-btn:hover{background:#f1f5f9}.vx-pri{background:#0284c7;border-color:#0284c7;color:#fff}.vx-pri:hover{background:#0369a1}.vx-dng{color:#be123c}
 .vx-err{color:#be123c;font-size:.78rem;font-weight:600;margin-top:.2rem}
 .vx-bar{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:space-between;margin-bottom:.9rem}
 .vx-bar input[type=search]{border:1px solid #cbd5e1;border-radius:.6rem;padding:.55rem .75rem;font-size:.85rem;min-width:14rem;flex:1;max-width:26rem}
 .vx-wrap{overflow-x:auto;border:1px solid #e5e7eb;border-radius:.8rem}
 .vx-t{width:100%;border-collapse:collapse;font-size:.82rem;min-width:46rem}
 .vx-t th{background:#f1f5f9;color:#475569;text-align:left;font-size:.68rem;text-transform:uppercase;letter-spacing:.04em;padding:.6rem .7rem;border-bottom:1px solid #e2e8f0}
 .vx-t td{padding:.6rem .7rem;border-bottom:1px solid #eef2f6;vertical-align:middle;color:#1e293b}.vx-t tr:last-child td{border-bottom:0}.vx-t tr:hover td{background:#f8fafc}
 .vx-ic{border:0;background:transparent;color:#64748b;cursor:pointer;padding:.25rem .35rem;border-radius:.4rem}.vx-ic:hover{background:#e2e8f0;color:#0f172a}
 .vx-pw{font-family:ui-monospace,Consolas,monospace;letter-spacing:.04em}.vx-note{color:#64748b;font-size:.76rem;max-width:20rem}
 .vx-info{display:flex;gap:.6rem;align-items:flex-start;background:#ecfeff;border:1px solid #a5f3fc;color:#155e75;border-radius:.8rem;padding:.7rem .9rem;font-size:.76rem;line-height:1.5;margin-bottom:1rem}
 .vx-warn{background:#fffbeb;border-color:#fde68a;color:#92400e}
 .vx-ov{position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:90;display:flex;align-items:center;justify-content:center;padding:1rem}
 .vx-dlg{background:#fff;border-radius:1rem;padding:1.25rem;width:100%;max-width:34rem;max-height:92vh;overflow:auto}.vx-dlg h4{font-weight:800;margin-bottom:.8rem;color:#0f172a}
 .vx-row{display:flex;gap:.4rem}.vx-row>input{flex:1}.vx-acts{display:flex;gap:.5rem;justify-content:flex-end;margin-top:1rem}
 `;document.head.appendChild(s)}

 const setupHTML=()=>`<section class="vx-card vx-lock"><h4><i class="fas fa-shield-alt" style="color:#0284c7"></i> Şifre kasasını oluşturun</h4>
  <p>Okulun e-Okul, MEBBİS, DYS, e-posta gibi hesap bilgilerini burada saklayabilirsiniz. Kayıtlar, belirleyeceğiniz <b>ana parola</b> ile bu cihazda şifrelenir; JSON yedeğine de şifreli girer. <b>Ana parola kaybolursa kayıtlar geri getirilemez</b>, bu yüzden güvenli bir yere not edin.</p>
  <form id="vx-setup" class="vx-f" autocomplete="off"><label>Ana parola (en az 8 karakter)<input name="p1" type="password" required minlength="8" autocomplete="new-password"></label>
  <label>Ana parola (tekrar)<input name="p2" type="password" required minlength="8" autocomplete="new-password"></label>
  ${err?`<div class="vx-err">${esc(err)}</div>`:''}<button class="vx-btn vx-pri" type="submit" style="justify-content:center"><i class="fas fa-lock"></i> Kasayı oluştur</button></form></section>`;
 const unlockHTML=()=>`<section class="vx-card vx-lock"><h4><i class="fas fa-lock" style="color:#0284c7"></i> Kasa kilitli</h4><p>Kayıtları görmek için ana parolanızı girin. Sayfadan ayrılınca veya ${IDLE/60000} dakika hareketsiz kalınca kasa yeniden kilitlenir.</p>
  <form id="vx-unlock" class="vx-f"><label>Ana parola<input name="p" type="password" required autofocus autocomplete="current-password"></label>${err?`<div class="vx-err">${esc(err)}</div>`:''}
  <button class="vx-btn vx-pri" type="submit" style="justify-content:center"><i class="fas fa-unlock"></i> Kilidi aç</button></form></section>`;
 const vaultHTML=()=>{
  const k=norm(q),list=items.slice().sort((a,b)=>a.sys.localeCompare(b.sys,'tr')).filter(x=>!k||norm([x.sys,x.user,x.url,x.note].join(' ')).includes(k));
  const rows=list.map(x=>{const open=shown.has(x.id),u=safeUrl(x.url);
   return `<tr><td><b>${esc(x.sys)}</b></td><td>${x.user?`${esc(x.user)} <button class="vx-ic" data-vx-copy="user:${esc(x.id)}" title="ID'yi kopyala" aria-label="ID'yi kopyala"><i class="far fa-copy"></i></button>`:'—'}</td>
   <td><span class="vx-pw">${open?esc(x.pass):'••••••••••'}</span> <button class="vx-ic" data-vx-eye="${esc(x.id)}" title="${open?'Gizle':'Göster'}" aria-label="Şifreyi ${open?'gizle':'göster'}"><i class="far fa-eye${open?'-slash':''}"></i></button><button class="vx-ic" data-vx-copy="pass:${esc(x.id)}" title="Şifreyi kopyala" aria-label="Şifreyi kopyala"><i class="far fa-copy"></i></button></td>
   <td>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" style="color:#0369a1">${esc(host(u))} <i class="fas fa-external-link-alt" style="font-size:.65rem"></i></a>`:'—'}</td>
   <td class="vx-note">${esc(x.note)||'—'}</td>
   <td style="white-space:nowrap"><button class="vx-ic" data-vx-edit="${esc(x.id)}" title="Düzenle" aria-label="Düzenle"><i class="fas fa-pen"></i></button><button class="vx-ic vx-dng" data-vx-del="${esc(x.id)}" title="Sil" aria-label="Sil"><i class="fas fa-trash"></i></button></td></tr>`}).join('');
  return `<div class="vx-info"><i class="fas fa-shield-alt" style="margin-top:.15rem"></i><div>Kasa açık. Şifreler ekranda gizli tutulur; “göz” simgesi ${SHOW_MS/1000} sn gösterir, kopyalanan şifre ${CLIP_MS/1000} sn sonra panodan silinir. Bu sayfayı PDF olarak almak şifreleri göstermez.</div></div>
  <section class="vx-card"><div class="vx-bar"><input type="search" id="vx-q" placeholder="Sistem, ID, web adresi veya açıklama ara…" value="${esc(q)}" aria-label="Kasada ara">
   <div style="display:flex;gap:.4rem;flex-wrap:wrap"><button class="vx-btn vx-pri" data-vx-add><i class="fas fa-plus"></i> Yeni kayıt</button><button class="vx-btn" data-vx-lock><i class="fas fa-lock"></i> Kilitle</button></div></div>
   <div class="vx-wrap"><table class="vx-t"><thead><tr><th>Sistem / Hizmet</th><th>ID / Kullanıcı adı</th><th>Şifre</th><th>Web adresi</th><th>Açıklama</th><th></th></tr></thead><tbody>${rows||`<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:1.6rem">${items.length?'Aramaya uyan kayıt yok.':'Henüz kayıt yok. “Yeni kayıt” ile ekleyin veya Excel / Word tablosunu kopyalayıp bu sayfada Ctrl+V yapın.'}</td></tr>`}</tbody></table></div>
   <p style="font-size:.7rem;color:#94a3b8;margin-top:.6rem">${items.length} kayıt · Toplu ekleme: Excel / Word tablosunda sütun sırası <b>Sistem · ID · Şifre · Web adresi · Açıklama</b>; kopyalayıp bu sayfada Ctrl+V yapın.</p></section>
  <details class="vx-card"><summary style="cursor:pointer;font-weight:700;font-size:.85rem;color:#334155">Kasa ayarları</summary><div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.8rem"><button class="vx-btn" data-vx-chpw><i class="fas fa-key"></i> Ana parolayı değiştir</button><button class="vx-btn vx-dng" data-vx-reset><i class="fas fa-trash"></i> Kasayı sıfırla (tüm kayıtları sil)</button></div></details>`};

 A.mods.sifre=()=>{const h=A.head('Okul Şifreleri','sifre');
  if(!supported())return h+`<div class="vx-info vx-warn"><i class="fas fa-exclamation-triangle"></i><div>Şifreleme için güvenli bağlantı (HTTPS) gerekir. Uygulamayı https:// adresiyle açın.</div></div>`;
  return h+(!has()?setupHTML():!ck?unlockHTML():vaultHTML())};

 const modal=(html,onSubmit)=>{document.getElementById('vx-ov')?.remove();const o=document.createElement('div');o.id='vx-ov';o.className='vx-ov';
  o.innerHTML=`<div class="vx-dlg" role="dialog" aria-modal="true">${html}</div>`;document.body.appendChild(o);
  o.addEventListener('click',e=>{if(e.target===o||e.target.closest('[data-vx-x]'))o.remove()});
  const f=o.querySelector('form');f&&f.addEventListener('submit',async e=>{e.preventDefault();if(await onSubmit(f,o)!==false)o.remove()});
  const first=o.querySelector('input:not([type=hidden])');first&&first.focus();return o};
 const recForm=x=>`<h4>${x?'Kaydı düzenle':'Yeni kayıt'}</h4><form class="vx-f" autocomplete="off"><input type="hidden" name="id" value="${esc(x?.id||'')}">
  <label>Sistem / Hizmet<input name="sys" required maxlength="80" list="vx-sys-list" placeholder="Örn. e-Okul (VBS)" value="${esc(x?.sys||'')}"></label>
  <datalist id="vx-sys-list">${['e-Okul (VBS)','MEBBİS','DYS','MEB Kurumsal E-posta','EBYS','e-Yönetim','Okul İnternet Sitesi','Modem / Wi-Fi','Güvenlik Kamerası','Alarm Sistemi','e-Devlet','Sosyal Medya Hesabı','Bilgisayar / Etkileşimli Tahta'].map(s=>`<option value="${esc(s)}">`).join('')}</datalist>
  <label>ID / Kullanıcı adı<input name="user" maxlength="120" autocomplete="off" value="${esc(x?.user||'')}"></label>
  <label>Şifre<div class="vx-row"><input name="pass" id="vx-pass" type="text" maxlength="200" autocomplete="off" spellcheck="false" value="${esc(x?.pass||'')}"><button type="button" class="vx-btn" data-vx-gen title="Güçlü şifre üret"><i class="fas fa-random"></i> Üret</button></div><span id="vx-str" style="font-size:.7rem;font-weight:700"></span></label>
  <label>Web adresi<input name="url" maxlength="300" placeholder="https://…" value="${esc(x?.url||'')}"></label>
  <label>Açıklama<textarea name="note" rows="2" maxlength="500" placeholder="Hangi işlem için kullanılıyor, kimde kayıtlı vb.">${esc(x?.note||'')}</textarea></label>
  <div class="vx-acts"><button type="button" class="vx-btn" data-vx-x>Vazgeç</button><button type="submit" class="vx-btn vx-pri"><i class="fas fa-save"></i> Kaydet</button></div></form>`;
 const showStr=()=>{const p=document.getElementById('vx-pass'),s=document.getElementById('vx-str');if(!p||!s)return;if(!p.value){s.textContent='';return}const [t,c]=strength(p.value);s.textContent='Güç: '+t;s.style.color=c};
 const copy=async(text,label)=>{try{await navigator.clipboard.writeText(text);A.toast(label+' kopyalandı'+(label==='Şifre'?` (${CLIP_MS/1000} sn sonra panodan silinir)`:''));
  if(label==='Şifre')setTimeout(()=>{navigator.clipboard.writeText('').catch(()=>{})},CLIP_MS)}catch(_){A.toast('Kopyalanamadı; tarayıcı pano iznini kontrol edin.')}};

 document.addEventListener('submit',async e=>{
  const f=e.target;
  if(f.id==='vx-setup'){e.preventDefault();const p1=f.elements.p1.value,p2=f.elements.p2.value;
   if(p1!==p2){err='Ana parolalar aynı değil.';A.render();return}if(p1.length<8){err='Ana parola en az 8 karakter olmalı.';A.render();return}
   try{const salt=crypto.getRandomValues(new Uint8Array(16));ck=await derive(p1,salt,ITER);items=[];Store.cache()[KEY]={v:1,salt:b64(salt),iter:ITER};await seal();err='';touch();A.render();A.toast('Kasa oluşturuldu.')}
   catch(x){ck=null;items=null;err='Kasa oluşturulamadı.';A.render()}return}
  if(f.id==='vx-unlock'){e.preventDefault();const pw=f.elements.p.value,v=vault();
   try{const key=await derive(pw,unb64(v.salt),v.iter||ITER);const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(v.iv)},key,unb64(v.ct));
    const o=JSON.parse(td.decode(pt));ck=key;items=Array.isArray(o.items)?o.items:[];err='';touch();A.render()}
   catch(x){await new Promise(r=>setTimeout(r,800));err='Ana parola yanlış.';A.render()}}
 });
 document.addEventListener('input',e=>{
  if(e.target.id==='vx-q'){q=e.target.value;const pos=e.target.selectionStart;A.render();const n=document.getElementById('vx-q');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(_){}}}
  if(e.target.id==='vx-pass')showStr()});
 document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-vx-add],[data-vx-edit],[data-vx-del],[data-vx-eye],[data-vx-copy],[data-vx-lock],[data-vx-gen],[data-vx-chpw],[data-vx-reset]');if(!t||!ck)return;
  const find=id=>items.find(x=>x.id===id);
  if('vxLock' in t.dataset){lock();return}
  if('vxGen' in t.dataset){const p=document.getElementById('vx-pass');if(p){p.value=gen();showStr()}return}
  if('vxAdd' in t.dataset||'vxEdit' in t.dataset){const x='vxEdit' in t.dataset?find(t.dataset.vxEdit):null;
   const o=modal(recForm(x),async f=>{const d=Object.fromEntries(new FormData(f));const rec={id:d.id||uid(),sys:d.sys.trim(),user:d.user.trim(),pass:d.pass,url:d.url.trim(),note:d.note.trim()};
    if(!rec.sys){A.toast('Sistem / hizmet adı gerekli');return false}
    const i=items.findIndex(y=>y.id===rec.id);if(i>=0)items[i]=rec;else items.push(rec);await seal();A.render();A.toast('Kayıt kaydedildi.')});showStr();return}
  if('vxDel' in t.dataset){const x=find(t.dataset.vxDel);if(x&&confirm(`“${x.sys}” kaydı silinsin mi?`)){items=items.filter(y=>y.id!==x.id);await seal();A.render();A.toast('Kayıt silindi.')}return}
  if('vxEye' in t.dataset){const id=t.dataset.vxEye;if(shown.has(id)){clearTimeout(shown.get(id));shown.delete(id)}else shown.set(id,setTimeout(()=>{shown.delete(id);if(A.cur==='sifre'&&ck)A.render()},SHOW_MS));A.render();return}
  if('vxCopy' in t.dataset){const [kind,id]=t.dataset.vxCopy.split(':'),x=find(id);if(!x)return;copy(kind==='pass'?x.pass:x.user,kind==='pass'?'Şifre':'ID');return}
  if('vxChpw' in t.dataset){modal(`<h4>Ana parolayı değiştir</h4><form class="vx-f" autocomplete="off"><label>Yeni ana parola (en az 8 karakter)<input name="p1" type="password" required minlength="8" autocomplete="new-password"></label><label>Yeni ana parola (tekrar)<input name="p2" type="password" required minlength="8" autocomplete="new-password"></label><div class="vx-acts"><button type="button" class="vx-btn" data-vx-x>Vazgeç</button><button class="vx-btn vx-pri" type="submit">Değiştir</button></div></form>`,async f=>{
    if(f.elements.p1.value!==f.elements.p2.value){A.toast('Ana parolalar aynı değil');return false}
    const salt=crypto.getRandomValues(new Uint8Array(16));ck=await derive(f.elements.p1.value,salt,ITER);const v=vault();v.salt=b64(salt);v.iter=ITER;Store.cache()[KEY]=v;await seal();A.toast('Ana parola değiştirildi. Eski yedeklerde eski parola geçerlidir.')});return}
  if('vxReset' in t.dataset){if(confirm('Tüm şifre kayıtları kalıcı olarak silinecek ve ana parola kaldırılacak. Emin misiniz?')&&confirm('Bu işlem geri alınamaz. Devam edilsin mi?')){Store.cache()[KEY]={};Store.save(KEY);lock(false);A.render();A.toast('Kasa sıfırlandı.')}}
 });

 /* Excel / Word tablosundan toplu ekleme: Sistem · ID · Şifre · Web adresi · Açıklama */
 const pasteRows=rows=>{rows=rows.map(r=>r.map(c=>String(c??'').trim())).filter(r=>r.some(Boolean));if(!rows.length)return [];
  const h=rows[0].map(norm),f=(...k)=>h.findIndex(x=>k.some(y=>x===y||x.includes(y)));
  let m={pass:f('sifre','parola'),user:f('kullanici','id','eposta','hesap'),url:f('web','adres','url','link'),note:f('aciklama','not')};
  if(m.pass>=0){rows.shift();const used=Object.values(m).filter(i=>i>=0);m.sys=f('sistem','hizmet','uygulama','program','kurum');if(m.sys<0)m.sys=[0,1,2,3,4].find(i=>i<h.length&&!used.includes(i))??0}
  else m={sys:0,user:1,pass:2,url:3,note:4};
  return rows.map(r=>({id:uid(),sys:r[m.sys]||'',user:m.user>=0?r[m.user]||'':'',pass:m.pass>=0?r[m.pass]||'':'',url:m.url>=0?r[m.url]||'':'',note:m.note>=0?r[m.note]||'':''})).filter(x=>x.sys)};
 document.addEventListener('paste',async e=>{
  if(A.cur!=='sifre'||!ck)return;const el=e.target;if(el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable))return;
  const text=(e.clipboardData||window.clipboardData).getData('text').replace(/[\r\n]+$/,'');if(!/[\t\n\r]/.test(text))return;e.preventDefault();
  const recs=pasteRows(A.parseTSV(text));if(!recs.length){A.toast('Yapıştırılan veride kayıt bulunamadı.');return}
  if(!confirm(`${recs.length} kayıt kasaya eklenecek (şifreli saklanır). Devam edilsin mi?`))return;
  items.push(...recs);await seal();A.render();A.toast(recs.length+' kayıt eklendi.')});
})();
