/* Görev ve iş takibi: cihazdaki IndexedDB'de saklanır, çevrimdışı çalışır. */
(()=>{
  const KEY='mni_tasks', DUTY_KEY='mni_deputy_duty_pdf_2026_27';
  const rows=()=>Store.get(KEY,[]);
  const esc=App.esc;
  const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
  const fmt=d=>d?new Date(d+'T00:00:00').toLocaleDateString('tr-TR'):'Tarih belirtilmedi';
  const save=()=>Store.save(KEY);
  const open=()=>rows().filter(x=>x.status!=='Tamamlandı');
  const overdue=()=>open().filter(x=>x.due&&x.due<today());
  /* Boş iskelet: okulun maddeleri ve görev dağılımı okul verisi JSON dosyasından gelir. */
  const DUTY_DEFAULT={
    title:'MÜDÜR YARDIMCILARI GÖREV ALANLARI',
    section1:'1. GÖREVLENDİRME MAKAM ONAYI VE YASAL DAYANAKLAR',
    legal:'',
    purpose:'',
    section2:'2. TEMEL ÇALIŞMA ESASLARI VE İDARİ SORUMLULUKLAR',
    rules:[],
    section3:'3. GÖREV DAĞILIM TABLOSU',
    headers:['Görev Alanı','MÜDÜR YARDIMCISI 1','MÜDÜR YARDIMCISI 2'],
    duties:[],
    section4:'4. TEBLİĞ VE TEBELLÜĞ ZAPTI',
    receipt:'Yukarıda belirtilen görev tanımı, çalışma esasları ve yasal sorumluluklar tarafıma tebliğ edilmiş, bir örneği elden teslim alınmıştır.',
    signHeaders:['Tebliğ Edilen Personel','Görevi / Unvanı','Tebliğ Tarihi','İmza'],
    signatures:[['Ad Soyad','Müdür Yardımcısı','....................',''],['Ad Soyad','Müdür Yardımcısı','....................','']],
    approval:['UYGUNDUR','..... / ..... / 20.....','Ad Soyad','Okul Müdürü']
  };
  const duty=()=>Store.get(DUTY_KEY,JSON.parse(JSON.stringify(DUTY_DEFAULT)));
  (App.mergeDefaults=App.mergeDefaults||{})[DUTY_KEY]=()=>DUTY_DEFAULT;
  const saveDuty=()=>Store.save(DUTY_KEY);
  const edit=(text,attrs='')=>`<span contenteditable="true" spellcheck="false" class="duty-edit" ${attrs}>${esc(text||'')}</span>`;
  const lines=text=>esc(text||'');
  const dutyHTML=()=>{
    const d=duty();
    const dutyRows=d.duties.map((r,ri)=>`<tr><td class="duty-area"><div class="duty-area-inner">${edit(r[0],`data-duty-row="${ri}" data-duty-col="0"`)}<button type="button" class="duty-remove" data-duty-delete="${ri}" title="Satırı sil" aria-label="Görev satırını sil"><i class="fas fa-trash"></i></button></div></td><td>${edit(r[1],`data-duty-row="${ri}" data-duty-col="1"`)}</td><td>${edit(r[2],`data-duty-row="${ri}" data-duty-col="2"`)}</td></tr>`).join('');
    const rules=d.rules.map((r,ri)=>`<li><span>${edit(r,`data-duty-rule="${ri}"`)}</span><button type="button" class="duty-remove" data-duty-rule-delete="${ri}" title="Maddeyi sil" aria-label="Maddeyi sil"><i class="fas fa-trash"></i></button></li>`).join('');
    const sigRows=d.signatures.map((r,ri)=>`<tr>${r.map((c,ci)=>`<td>${edit(c,`data-duty-sign-row="${ri}" data-duty-sign-col="${ci}"`)}</td>`).join('')}<td class="duty-sign-remove"><button type="button" class="duty-remove" data-duty-sign-delete="${ri}" title="İmza satırını sil" aria-label="İmza satırını sil"><i class="fas fa-trash"></i></button></td></tr>`).join('');
    return `<style>
      .duty-document{border:1px solid #e5e7eb;border-radius:16px;background:#fff;box-shadow:0 1px 3px #0f172a0b;overflow:hidden;margin-top:24px}
      .duty-banner{padding:18px 20px;background:#1e3a5f;color:white}.duty-banner h3{font-size:17px;font-weight:800;letter-spacing:.02em;margin:0}
      .duty-section{padding:16px 18px;border-bottom:1px solid #e5e7eb}.duty-section h4{background:#1e3a5f;color:#fff;padding:8px 10px;border-radius:5px;font-weight:750;font-size:13px;margin:0 0 12px}
      .duty-copy{font-size:12px;line-height:1.65;color:#334155;margin:7px 0}.duty-rules{list-style:none;padding:0;margin:0}.duty-rules li{display:flex;align-items:flex-start;gap:6px;margin:7px 0;color:#334155;font-size:12px;line-height:1.55}.duty-rules li:before{content:'•';color:#2563eb;font-weight:800}.duty-edit{white-space:pre-wrap;display:inline-block;min-width:12px;outline:none;border-radius:3px}.duty-edit:focus{background:#eff6ff;box-shadow:0 0 0 2px #93c5fd}
      .duty-table-wrap{overflow:auto}.duty-table{width:100%;min-width:800px;border-collapse:collapse;font-size:12px;line-height:1.45;color:#334155}.duty-table th,.duty-table td{border:1px solid #cbd5e1;padding:8px 9px;vertical-align:top}.duty-table th{background:#2f70ad;color:#fff;text-align:center;font-weight:750;white-space:pre-line}.duty-table td{white-space:pre-wrap}.duty-table tbody tr:nth-child(even){background:#f8fafc}.duty-table .duty-area{width:22%;background:#edf3f8;font-weight:700;color:#1e3a5f}.duty-table td:nth-child(2),.duty-table td:nth-child(3){width:39%}.duty-area-inner{display:flex;justify-content:space-between;gap:5px}.duty-area-inner .duty-edit{flex:1}.duty-toolbar{display:flex;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid #e5e7eb}.duty-add{border:0;border-radius:8px;padding:8px 12px;background:#0284c7;color:white;font-size:12px;cursor:pointer}.duty-remove{border:0;background:transparent;color:#be123c;cursor:pointer;padding:2px 4px;opacity:.75}.duty-remove:hover{opacity:1;background:#fff1f2;border-radius:5px}.duty-sign-table{width:100%;border-collapse:collapse;margin-top:12px;font-size:12px}.duty-sign-table th,.duty-sign-table td{border:1px solid #cbd5e1;padding:8px;text-align:left}.duty-sign-table th{background:#edf3f8;color:#1e3a5f}.duty-approval{text-align:right;padding:20px 8px 4px;color:#1e3a5f;line-height:1.8}.duty-approval .duty-edit{display:block;font-weight:700}.duty-save-note{font-size:11px;color:#64748b;margin:0 auto 0 18px;align-self:center}
      @media(max-width:700px){.duty-section{padding:12px}.duty-banner{padding:15px}.duty-table{min-width:740px}.duty-toolbar{justify-content:flex-start;flex-wrap:wrap}}
      @media print{#side,header,footer,.hd,.duty-toolbar,.duty-remove,.task-form,#task-notify{display:none!important}.duty-document{box-shadow:none;border:0;margin:0}.duty-table-wrap{overflow:visible}.duty-table{min-width:0;font-size:9px}.duty-table th,.duty-table td{padding:4px}.duty-section{break-inside:auto}.duty-section>h4{break-after:avoid}.duty-table tr,.duty-sign-table tr{break-inside:avoid}.duty-table thead,.duty-sign-table thead{display:table-header-group}}
    </style>
    <section class="duty-document">
      <div class="duty-banner"><h3>${edit(d.title,'data-duty-field="title"')}</h3></div>
      <div class="duty-section"><h4>${edit(d.section1,'data-duty-field="section1"')}</h4><p class="duty-copy">${edit(d.legal,'data-duty-field="legal"')}</p><p class="duty-copy">${edit(d.purpose,'data-duty-field="purpose"')}</p></div>
      <div class="duty-section"><h4>${edit(d.section2,'data-duty-field="section2"')}</h4><ol class="duty-rules">${rules}</ol><div class="duty-toolbar"><button type="button" class="duty-add" data-duty-add-rule><i class="fas fa-plus"></i> Madde ekle</button></div></div>
      <div class="duty-section"><h4>${edit(d.section3,'data-duty-field="section3"')}</h4><div class="duty-table-wrap"><table class="duty-table"><thead><tr>${d.headers.map((h,i)=>`<th>${edit(h,`data-duty-header="${i}"`)}</th>`).join('')}</tr></thead><tbody>${dutyRows}</tbody></table></div><div class="duty-toolbar"><span class="duty-save-note">Hücreleri tıklayıp düzenleyin; değişiklikler otomatik kaydedilir.</span><button type="button" class="duty-add" data-duty-add-row><i class="fas fa-plus"></i> Görev satırı ekle</button></div></div>
      <div class="duty-section"><h4>${edit(d.section4,'data-duty-field="section4"')}</h4><p class="duty-copy">${edit(d.receipt,'data-duty-field="receipt"')}</p><div class="duty-table-wrap"><table class="duty-sign-table"><thead><tr>${d.signHeaders.map((h,i)=>`<th>${edit(h,`data-duty-sign-header="${i}"`)}</th>`).join('')}<th></th></tr></thead><tbody>${sigRows}</tbody></table></div><div class="duty-toolbar"><button type="button" class="duty-add" data-duty-add-sign><i class="fas fa-plus"></i> Tebellüğ satırı ekle</button></div><div class="duty-approval">${d.approval.map((v,i)=>edit(v,`data-duty-approval="${i}"`)).join('')}</div></div>
    </section>`;
  };
  App.taskStats={open:()=>open().length,overdue:()=>overdue().length,today:()=>open().filter(x=>x.due===today()).length};
  App.checkTaskReminders=()=>{if(!('Notification'in window)||Notification.permission!=='granted')return;const day=today(),last=Store.get('mni_task_notice_day','');if(last===day)return;const due=open().filter(x=>x.due&&x.due<=day);if(due.length){new Notification('Okul görev hatırlatması',{body:`${due.length} açık görevin son tarihi bugün veya geçmiş. Görev listesini kontrol edin.`,icon:'icons/icon-192.png'});Store.cache().mni_task_notice_day=day;Store.save('mni_task_notice_day')}};
  App.mods.gorev=()=>{
    const list=rows().slice().sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
    const card=x=>`<article class="task-card ${x.status==='Tamamlandı'?'task-done':''}"><div class="flex items-start gap-3"><button type="button" class="task-check" data-task-toggle="${esc(x.id)}" aria-label="Görev durumunu değiştir"><i class="fas ${x.status==='Tamamlandı'?'fa-check-circle':'fa-circle'}"></i></button><div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2"><strong>${esc(x.title)}</strong><span class="task-priority p-${esc(x.priority||'Normal').toLowerCase()}">${esc(x.priority||'Normal')}</span></div><p class="text-xs text-gray-500 mt-1">${esc(x.owner||'Sorumlu belirtilmedi')} · Son tarih: ${fmt(x.due)}</p>${x.note?`<p class="text-sm text-gray-600 mt-2">${esc(x.note)}</p>`:''}<span class="task-status">${esc(x.status||'Bekliyor')}</span></div><button type="button" data-task-delete="${esc(x.id)}" class="text-rose-400 hover:text-rose-600 px-2" aria-label="Görevi sil"><i class="fas fa-trash"></i></button></div></article>`;
    return App.head('Görev ve İş Takibi','gorev')+
      `<div class="ui-stats">${App.stat('Açık görev','task_open_n','bg-sky-50 border-sky-200 text-sky-800')}${App.stat('Bugün teslim','task_today_n','bg-amber-50 border-amber-200 text-amber-800')}${App.stat('Süresi geçmiş','task_late_n','bg-rose-50 border-rose-200 text-rose-800')}</div>`+
      `<section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6"><h4 class="font-bold text-gray-800 mb-4 text-sm"><i class="fas fa-plus-circle text-sky-500 mr-2"></i>Yeni Görev Oluştur</h4><form id="task-form" class="task-form"><label>Görev başlığı<input name="title" required maxlength="120" placeholder="Örn. Bahçe düzenlemesini kontrol et"></label><label>Sorumlu kişi<input name="owner" maxlength="80" placeholder="Ad Soyad / Birim"></label><label>Son tarih<input name="due" type="date"></label><label>Öncelik<select name="priority"><option>Normal</option><option>Yüksek</option><option>Düşük</option></select></label><label class="task-note">Açıklama<textarea name="note" rows="2" maxlength="500" placeholder="Görevle ilgili kısa not"></textarea></label><div class="task-actions"><button class="tb tb-m" type="submit"><i class="fas fa-save"></i> Görevi Kaydet</button></div></form></section>`+
      `<section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6"><div class="flex flex-wrap justify-between items-center gap-2 mb-4"><h4 class="font-bold text-gray-800 text-sm">Görev Listesi <span class="text-gray-400 font-normal">(${list.length})</span></h4><button type="button" class="tb tb-s" id="task-notify"><i class="fas fa-bell"></i> Bildirim izni</button></div>${list.length?list.map(card).join(''):'<p class="text-sm text-gray-400 py-6 text-center">Henüz görev eklenmedi. İlk görevinizi yukarıdaki formdan oluşturabilirsiniz.</p>'}</section>`+
      dutyHTML();
  };
  App.fx.task_open_n=()=>open().length;App.fx.task_today_n=()=>App.taskStats.today();App.fx.task_late_n=()=>overdue().length;
  const setDuty=(key,value)=>{duty()[key]=value;saveDuty()};
  document.addEventListener('input',e=>{
    const t=e.target;
    if(!t.matches('.duty-edit'))return;
    const v=t.innerText;
    if(t.dataset.dutyField){setDuty(t.dataset.dutyField,v);return}
    if(t.dataset.dutyRule!==undefined){duty().rules[Number(t.dataset.dutyRule)]=v;saveDuty();return}
    if(t.dataset.dutyHeader!==undefined){duty().headers[Number(t.dataset.dutyHeader)]=v;saveDuty();return}
    if(t.dataset.dutyRow!==undefined){duty().duties[Number(t.dataset.dutyRow)][Number(t.dataset.dutyCol)]=v;saveDuty();return}
    if(t.dataset.dutySignRow!==undefined){duty().signatures[Number(t.dataset.dutySignRow)][Number(t.dataset.dutySignCol)]=v;saveDuty();return}
    if(t.dataset.dutySignHeader!==undefined){duty().signHeaders[Number(t.dataset.dutySignHeader)]=v;saveDuty();return}
    if(t.dataset.dutyApproval!==undefined){duty().approval[Number(t.dataset.dutyApproval)]=v;saveDuty()}
  });
  document.addEventListener('submit',e=>{if(e.target.id!=='task-form')return;e.preventDefault();const f=new FormData(e.target);const title=String(f.get('title')||'').trim();if(!title)return;rows().push({id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()),title,owner:String(f.get('owner')||'').trim(),due:String(f.get('due')||''),priority:String(f.get('priority')||'Normal'),note:String(f.get('note')||'').trim(),status:'Bekliyor',created:new Date().toISOString()});save();App.render();App.toast('Görev kaydedildi')});
  document.addEventListener('click',async e=>{
    const t=e.target.closest('[data-task-toggle]');if(t){const x=rows().find(r=>r.id===t.dataset.taskToggle);if(x){x.status=x.status==='Tamamlandı'?'Bekliyor':'Tamamlandı';x.completed=x.status==='Tamamlandı'?new Date().toISOString():'';save();App.render()}return}
    const d=e.target.closest('[data-task-delete]');if(d){if(confirm('Bu görev kalıcı olarak silinsin mi?')){const a=rows(),i=a.findIndex(r=>r.id===d.dataset.taskDelete);if(i>=0)a.splice(i,1);save();App.render();App.toast('Görev silindi')}return}
    if(e.target.closest('[data-duty-add-row]')){duty().duties.push(['Yeni görev alanı','','']);saveDuty();App.render();return}
    const dr=e.target.closest('[data-duty-delete]');if(dr){if(confirm('Bu görev satırı silinsin mi?')){duty().duties.splice(Number(dr.dataset.dutyDelete),1);saveDuty();App.render()}return}
    if(e.target.closest('[data-duty-add-rule]')){duty().rules.push('Yeni çalışma ilkesi');saveDuty();App.render();return}
    const rr=e.target.closest('[data-duty-rule-delete]');if(rr){if(confirm('Bu madde silinsin mi?')){duty().rules.splice(Number(rr.dataset.dutyRuleDelete),1);saveDuty();App.render()}return}
    if(e.target.closest('[data-duty-add-sign]')){duty().signatures.push(['','','','']);saveDuty();App.render();return}
    const sr=e.target.closest('[data-duty-sign-delete]');if(sr){if(confirm('Bu tebellüğ satırı silinsin mi?')){duty().signatures.splice(Number(sr.dataset.dutySignDelete),1);saveDuty();App.render()}return}
    if(e.target.closest('#task-notify')){if(!('Notification'in window)){App.toast('Bu tarayıcı bildirimleri desteklemiyor');return}const p=await Notification.requestPermission();App.toast(p==='granted'?'Bildirim izni verildi':'Bildirim izni verilmedi')}
  });
})();
