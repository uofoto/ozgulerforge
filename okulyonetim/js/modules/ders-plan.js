/* Ders Programı: Okul Yönetim Sistemi'nin yerel ekranı, menüsü ve ortak bildirimleriyle çalışır. */
(()=>{
  const STORAGE_KEY='dersplan-data-v1';
  let scheduler=null, data=null, allClassesMode=false, selectedClass='', toastTimer=null;
  const $=selector=>document.querySelector(selector);
  const esc=value=>App.esc(value);
  const safeId=()=>`lesson-${globalThis.crypto?.randomUUID?.()||`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`}`;

  function normalizeTeachers(raw={}){
    const fallback=scheduler.defaultTeachers();
    return Object.fromEntries(scheduler.SUBJECTS.map(subject=>{
      const names=scheduler.teacherPool(raw,subject);
      if(subject==='İngilizce') for(const name of fallback[subject]) if(names.length<2&&!names.includes(name)) names.push(name);
      return [subject,names.length?names:fallback[subject]];
    }));
  }
  function normalizeTargets(raw={}){
    const defaults=scheduler.defaultTargets();
    if(!Array.isArray(raw.englishGrades)||!Array.isArray(raw.sportGrades)||!Array.isArray(raw.religionGrades)) return defaults;
    return {...defaults,...raw};
  }
  function defaultData(){
    const classes=scheduler.defaultClasses(),teachers=scheduler.defaultTeachers(),targets=scheduler.defaultTargets();
    return {schoolYear:'2026–27',classes,teachers,targets,lessons:scheduler.createDefaultSchedule(classes,teachers,targets)};
  }
  function loadData(){
    try{
      const saved=JSON.parse(localStorage.getItem(STORAGE_KEY));
      if(saved&&Array.isArray(saved.classes)&&saved.teachers&&Array.isArray(saved.lessons)){
        const oldDefaults=[1,2,3,4].flatMap(grade=>['A','B','C'].map(section=>`${grade}-${section}`));
        const hasOldDefaultClasses=saved.classes.length===oldDefaults.length&&saved.classes.every((name,index)=>name===oldDefaults[index]);
        const current=scheduler.defaultClasses();
        const hasCurrentDefaultClasses=saved.classes.length===current.length&&saved.classes.every((name,index)=>name===current[index]);
        const oldTeacherShape=!Array.isArray(saved.teachers['İngilizce']);
        const teachers=normalizeTeachers(saved.teachers),targets=normalizeTargets(saved.targets);
        const oldTargets=!Array.isArray(saved.targets?.englishGrades);
        const lessons=scheduler.retainInDayLessons(saved.lessons);
        const migrate=current.length>0&&(hasOldDefaultClasses||(hasCurrentDefaultClasses&&oldTeacherShape)||oldTargets);
        if(migrate){
          const classes=hasOldDefaultClasses?scheduler.defaultClasses():saved.classes;
          data={...saved,schoolYear:saved.schoolYear||'2026–27',classes,teachers,targets,lessons:scheduler.createDefaultSchedule(classes,teachers,targets)};
          persist();
        }else{
          data={...saved,schoolYear:saved.schoolYear||'2026–27',teachers,targets,lessons};
          if(lessons.length!==saved.lessons.length) persist();
        }
      }else{data=defaultData();persist()}
    }catch(error){
      console.warn('Ders programı verisi okunamadı; varsayılan çizelge hazırlanıyor.',error);
      data=defaultData();persist();
    }
  }
  function persist(){
    try{
      localStorage.setItem(STORAGE_KEY,JSON.stringify(data));
      const status=$('#dp-save-status'); if(status) status.textContent='Bu cihazda kayıtlı';
      return true;
    }catch(error){
      console.error('Ders programı kaydedilemedi:',error);
      const status=$('#dp-save-status'); if(status) status.textContent='Kayıt yapılamadı';
      return false;
    }
  }
  function showToast(message){App.toast(message)}
  function selectedLessons(){return data.lessons.filter(item=>item.className===selectedClass)}
  function buildTable(){
    const {DAYS,PERIODS,SUBJECT_COLORS,periodTime}=scheduler;
    const classes=data.classes.map(name=>`<option value="${esc(name)}"${name===selectedClass?' selected':''}>${esc(name)}</option>`).join('');
    if(allClassesMode){
      const labels=Array.from({length:PERIODS},(_,index)=>`<span>${index+1}. ders</span>`).join('');
      const rows=data.classes.map(className=>{
        const days=DAYS.map(day=>{
          const slots=[];
          for(let period=1;period<=PERIODS;){
            const lesson=data.lessons.find(item=>item.className===className&&item.day===day&&Number(item.period)===period);
            if(!lesson){slots.push('<span class="dp-overview-slot empty" aria-hidden="true"></span>');period++;continue}
            const next=data.lessons.find(item=>item.className===className&&item.day===day&&Number(item.period)===period+1);
            const span=next&&next.subject===lesson.subject&&next.teacher===lesson.teacher?2:1;
            const color=SUBJECT_COLORS[lesson.subject]||'sport';
            const short={İngilizce:'İng.', 'Din Kültürü':'Din', Spor:'Spor'}[lesson.subject]||lesson.subject;
            const initials=lesson.teacher.split(/\s+/).map(part=>part[0]).join('').slice(0,4);
            const time=span===2?`${periodTime(period).split('–')[0]}–${periodTime(period+1).split('–')[1]}`:periodTime(period);
            const title=`${lesson.subject} · ${lesson.teacher} · ${day} ${time}`;
            slots.push(`<button class="dp-overview-slot ${color}" style="grid-column:span ${span}" title="${esc(title)}" data-dp-edit="${esc(lesson.id)}"><strong>${esc(short)}</strong><small>${esc(initials)}</small></button>`);period+=span;
          }
          return `<td><div class="dp-overview-grid">${slots.join('')}</div></td>`;
        }).join('');
        return `<tr><th>${esc(className)}</th>${days}</tr>`;
      }).join('');
      return `<div class="dp-table-scroll"><table class="dp-table dp-all-table"><thead><tr><th>ŞUBE</th>${DAYS.map(day=>`<th><span class="dp-day-name">${day.toLocaleUpperCase('tr')}</span><span class="dp-period-labels">${labels}</span></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    const lessons=selectedLessons();
    const head=`<thead><tr><th>SAAT</th>${DAYS.map(day=>`<th>${day.toLocaleUpperCase('tr')}</th>`).join('')}</tr></thead>`;
    const body=Array.from({length:PERIODS},(_,index)=>{
      const period=index+1;
      const cells=DAYS.map(day=>{
        const lesson=lessons.find(item=>item.day===day&&Number(item.period)===period);
        if(!lesson) return `<td><button class="dp-lesson-cell empty" data-dp-add-day="${day}" data-dp-add-period="${period}" aria-label="${esc(selectedClass)} ${day} ${period}. saate ders ekle">＋</button></td>`;
        const color=SUBJECT_COLORS[lesson.subject]||'sport';
        return `<td><button class="dp-lesson-cell ${color}" data-dp-edit="${esc(lesson.id)}" aria-label="${esc(lesson.subject)}, ${esc(lesson.teacher)}, düzenlemek için seç"><strong>${esc(lesson.subject)}</strong><small>${esc(lesson.teacher)}</small></button></td>`;
      }).join('');
      return `<tr><td><span class="dp-period-label">${String(period).padStart(2,'0')}. DERS</span><span class="dp-period-time">${scheduler.periodTime(period)}</span></td>${cells}</tr>`;
    }).join('');
    return `<div class="dp-table-scroll"><table class="dp-table">${head}<tbody>${body}</tbody></table></div>`;
  }
  function renderModule(){
    if(!scheduler) return `${App.head('Ders Programı','ders-plan')}<section class="dp-loading"><i class="fas fa-circle-notch fa-spin"></i> Ders programı hazırlanıyor…</section>`;
    if(!data) loadData();
    if(!selectedClass||!data.classes.includes(selectedClass)) selectedClass=data.classes.find(name=>data.lessons.some(item=>item.className===name))||data.classes[0]||'';
    const {SUBJECTS,lessonTarget}=scheduler;
    const counts=Object.fromEntries(SUBJECTS.map(subject=>[subject,data.lessons.filter(item=>item.subject===subject).length]));
    const targets={
      sport:lessonTarget(data.classes,data.targets.sportGrades,data.targets.sportPerClass),
      english:lessonTarget(data.classes,data.targets.englishGrades,data.targets.englishPerClass),
      religion:lessonTarget(data.classes,data.targets.religionGrades,data.targets.religionPerClass),
    };
    const classPicker=data.classes.map(name=>`<option value="${esc(name)}"${name===selectedClass?' selected':''}>${esc(name)}</option>`).join('');
    const classText=allClassesMode?`${data.classes.length} sınıf · 5 gün · ${scheduler.PERIODS} ders saati · tüm şubeler`:`${data.classes.length} sınıf · 5 gün · ${scheduler.PERIODS} ders saati · görüntülenen: ${esc(selectedClass||'—')}`;
    const visibleLessons=selectedLessons();
    const titleHtml=App.head('Ders Programı','ders-plan')+
      `<section class="dp-intro"><div><span class="dp-eyebrow">HAFTALIK ÇİZELGE <i></i> ${esc(data.schoolYear||'2026–27')}</span><p>Sınıfları planla, çakışmaları önle, haftayı hazırla.</p></div><div class="dp-total"><span class="dp-total-icon"><i class="fas fa-calendar-week"></i></span><div><strong>${data.lessons.length}</strong><small>planlanan ders saati</small></div></div></section>`;
    const metrics=`<section class="dp-metrics" aria-label="Haftalık ders yükleri">
      <article class="dp-metric sport"><div class="dp-metric-top"><i></i><b>Spor</b><span>${esc(data.targets.sportPerClass)} / şube · 3.–4. sınıf</span></div><div class="dp-metric-bottom"><strong>${counts.Spor}</strong><small>/ ${targets.sport} ders saati</small><div><i style="width:${Math.min(100,counts.Spor/Math.max(1,targets.sport)*100)}%"></i></div></div></article>
      <article class="dp-metric english"><div class="dp-metric-top"><i></i><b>İngilizce</b><span>${esc(data.targets.englishPerClass)} / şube · 2 öğretmen</span></div><div class="dp-metric-bottom"><strong>${counts.İngilizce}</strong><small>/ ${targets.english} ders saati</small><div><i style="width:${Math.min(100,counts.İngilizce/Math.max(1,targets.english)*100)}%"></i></div></div></article>
      <article class="dp-metric religion"><div class="dp-metric-top"><i></i><b>Din Kültürü</b><span>Yalnız 4. sınıf · ${scheduler.RELIGION_DAYS.length<5?scheduler.RELIGION_DAYS.join('/'):'her gün'}</span></div><div class="dp-metric-bottom"><strong>${counts['Din Kültürü']}</strong><small>/ ${targets.religion} ders saati</small><div><i style="width:${Math.min(100,counts['Din Kültürü']/Math.max(1,targets.religion)*100)}%"></i></div></div></article>
      <article class="dp-metric dp-total-metric"><div class="dp-metric-top"><i class="fas fa-layer-group"></i><b>Bu şube</b><span>${esc(selectedClass||'')}</span></div><div class="dp-metric-bottom"><strong>${visibleLessons.length}</strong><small>haftalık ders saati</small><div><i style="width:${Math.min(100,visibleLessons.length/30*100)}%"></i></div></div></article>
    </section>`;
    const schedule=`<section class="dp-panel"><div class="dp-print-title"><h2>${esc(App.schoolName())} · Haftalık Ders Programı</h2><p>${esc(allClassesMode?'Tüm sınıflar':selectedClass)} · ${esc(data.schoolYear||'2026–27')}</p></div><div class="dp-panel-head"><div><span class="dp-section-label">PROGRAM GÖRÜNÜMÜ</span><h4>Haftalık çizelge</h4></div><div class="dp-actions">
      <label class="dp-picker"><span>Sınıf</span><select id="dp-class-filter" aria-label="Sınıf seç"${allClassesMode?' disabled':''}>${classPicker}</select></label>
      <button class="dp-primary" type="button" data-dp-action="add"${allClassesMode?' disabled':''}><i class="fas fa-plus"></i>Ders ekle</button>
      <button class="dp-secondary" type="button" data-dp-action="auto"><i class="fas fa-random"></i><span>Otomatik dağıt</span></button>
      <button class="dp-secondary${allClassesMode?' is-active':''}" type="button" data-dp-action="all" aria-pressed="${allClassesMode}"><i class="fas fa-th"></i><span>${allClassesMode?'Tek sınıf':'Tüm sınıflar'}</span></button>
      <button class="dp-secondary" type="button" data-dp-action="settings"><i class="fas fa-cog"></i><span>Ayarlar</span></button><button class="dp-secondary" type="button" data-dp-action="paste"><i class="fas fa-paste"></i><span>Excel / Word\'den yapıştır</span></button>
    </div></div><div class="dp-meta"><span>${classText}</span><span class="dp-legend"><span><i class="sport"></i>Spor</span><span><i class="english"></i>İngilizce</span><span><i class="religion"></i>Din Kültürü</span></span></div>
      ${data.classes.length?buildTable():`<div class="dp-empty">Henüz sınıf eklenmemiş. <button type="button" data-dp-action="settings">Ayarlar bölümünden sınıf ekleyin</button></div>`}
      ${!allClassesMode&&data.classes.length&&visibleLessons.length===0?`<div class="dp-empty">Bu sınıf için henüz ders yok. <button type="button" data-dp-action="add">İlk dersi ekle</button></div>`:''}
      <div class="dp-panel-foot"><span><i class="fas fa-cloud"></i> Değişiklikler bu cihazda otomatik saklanır · <b id="dp-save-status">Bu cihazda kayıtlı</b></span><div><button type="button" class="dp-secondary" data-dp-action="print"><i class="fas fa-print"></i> Yazdır / PDF</button><button type="button" class="dp-secondary" data-dp-action="csv"><i class="fas fa-file-csv"></i> CSV indir</button></div></div>
    </section>`;
    const lessonOptions=(id,label,options)=>`<label>${label}<select id="${id}" required>${options}</select></label>`;
    const classOptions=data.classes.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
    const subjectOptions=scheduler.SUBJECTS.map(subject=>`<option value="${esc(subject)}">${esc(subject)}</option>`).join('');
    const dayOptions=scheduler.DAYS.map(day=>`<option value="${esc(day)}">${esc(day)}</option>`).join('');
    const periodOptions=Array.from({length:scheduler.PERIODS},(_,index)=>`<option value="${index+1}">${index+1}. ders saati · ${scheduler.periodTime(index+1)}</option>`).join('');
    const lessonDialog=`<dialog id="dp-lesson-dialog" class="dp-dialog"><form id="dp-lesson-form"><div class="dp-dialog-head"><div><span class="dp-section-label">PROGRAMDA DEĞİŞİKLİK</span><h4 id="dp-dialog-title">Ders ekle</h4></div><button type="button" class="dp-close" data-dp-close aria-label="Kapat">×</button></div><input type="hidden" id="dp-lesson-id"><div class="dp-form-grid">${lessonOptions('dp-lesson-class','Sınıf',classOptions)}${lessonOptions('dp-lesson-subject','Branş',subjectOptions)}${lessonOptions('dp-lesson-teacher','Öğretmen','')}${lessonOptions('dp-lesson-day','Gün',dayOptions)}${lessonOptions('dp-lesson-period','Ders saati',periodOptions)}</div><div id="dp-form-error" class="dp-form-error" role="alert" hidden></div><div class="dp-dialog-actions"><button type="button" class="dp-delete" data-dp-action="delete" hidden>Dersi sil</button><span></span><button type="button" class="dp-secondary" data-dp-close>Vazgeç</button><button type="submit" class="dp-primary">Kaydet</button></div></form></dialog>`;
    const teacherFields=scheduler.SUBJECTS.flatMap(subject=>scheduler.teacherPool(data.teachers,subject).map((name,index)=>`<label>${esc(subject)} öğretmeni${subject==='İngilizce'?` ${index+1}`:''}<input data-dp-teacher="${esc(subject)}" value="${esc(name)}" required maxlength="60"></label>`)).join('');
    const settingsDialog=`<dialog id="dp-settings-dialog" class="dp-dialog dp-settings-dialog"><form id="dp-settings-form"><div class="dp-dialog-head"><div><span class="dp-section-label">PROGRAMI KİŞİSELLEŞTİR</span><h4>Sınıflar ve öğretmenler</h4></div><button type="button" class="dp-close" data-dp-close aria-label="Kapat">×</button></div><label class="dp-settings-field">Eğitim-öğretim yılı<input id="dp-school-year" value="${esc(data.schoolYear||'2026–27')}" maxlength="20" required></label><label class="dp-settings-field">Sınıf adları <small>Her satıra bir sınıf adı yazın.</small><textarea id="dp-class-names" rows="5" required>${esc(data.classes.join('\n'))}</textarea></label><div class="dp-teachers">${teacherFields}</div><div class="dp-targets"><label>Spor · 3.–4. sınıf / şube<input id="dp-target-sport" type="number" min="0" max="8" value="${data.targets.sportPerClass}" required></label><label>İngilizce · 2.–4. sınıf / şube<input id="dp-target-english" type="number" min="0" max="8" value="${data.targets.englishPerClass}" required></label><label>Din Kültürü · 4. sınıf / şube<input id="dp-target-religion" type="number" min="0" max="8" value="${data.targets.religionPerClass}" required></label></div><p class="dp-hint">İngilizce 2–4. sınıflara; Spor 3–4. sınıflara; Din Kültürü yalnızca 4. sınıflara planlanır. Din Kültürü Salı veya Çarşamba gününe konur.</p><div class="dp-dialog-actions"><span></span><button type="button" class="dp-secondary" data-dp-close>Vazgeç</button><button type="submit" class="dp-primary">Ayarları kaydet</button></div></form></dialog>`;
    return titleHtml+metrics+schedule+lessonDialog+settingsDialog;
  }
  App.mods['ders-plan']=renderModule;

  function updateTeacherOptions(){
    if(!scheduler)return;
    const subject=$('#dp-lesson-subject')?.value, select=$('#dp-lesson-teacher'); if(!select)return;
    const current=select.value, names=scheduler.teacherPool(data.teachers,subject);
    select.innerHTML=names.map((name,index)=>`<option value="${esc(name)}">${esc(name)}${subject==='İngilizce'?` · ${index+1}. öğretmen`:''}</option>`).join('');
    if(names.includes(current))select.value=current;
  }
  function openLesson(lesson=null,defaults={}){
    if(!data.classes.length){showToast('Önce Ayarlar bölümünden bir sınıf ekleyin.');return}
    const dialog=$('#dp-lesson-dialog'); if(!dialog)return;
    $('#dp-dialog-title').textContent=lesson?'Dersi düzenle':'Ders ekle';
    $('#dp-lesson-id').value=lesson?.id||'';
    $('#dp-lesson-class').value=lesson?.className||selectedClass||data.classes[0];
    $('#dp-lesson-subject').value=lesson?.subject||'İngilizce'; updateTeacherOptions();
    $('#dp-lesson-teacher').value=lesson?.teacher||scheduler.teacherPool(data.teachers,$('#dp-lesson-subject').value)[0];
    $('#dp-lesson-day').value=lesson?.day||defaults.day||'Pazartesi';
    $('#dp-lesson-period').value=String(lesson?.period||defaults.period||1);
    const deleteButton=document.querySelector('[data-dp-action="delete"]'); if(deleteButton)deleteButton.hidden=!lesson;
    const error=$('#dp-form-error');error.hidden=true;error.textContent='';dialog.showModal();
  }
  function openSettings(){const dialog=$('#dp-settings-dialog');if(dialog)dialog.showModal()}
  function csvExport(){
    const {DAYS}=scheduler;
    const rows=[['Sınıf','Gün','Ders saati','Branş','Öğretmen'],...data.lessons.slice().sort((a,b)=>DAYS.indexOf(a.day)-DAYS.indexOf(b.day)||a.period-b.period||a.className.localeCompare(b.className,'tr')).map(item=>[item.className,item.day,item.period,item.subject,item.teacher])];
    const csv='\ufeff'+rows.map(row=>row.map(value=>`"${String(value).replaceAll('"','""')}"`).join(';')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download='ders-programi-haftalik.csv';document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);showToast('CSV programı indirildi.');
  }
  function openPrint(){
    const className=allClassesMode?'Tüm sınıflar':selectedClass;
    if(!className){showToast('Yazdırmak için önce bir sınıf ekleyin.');return}
    document.body.dataset.dpPrinting='true';
    const oldTitle=document.title;document.title=`${className.replace(/[^\p{L}\p{N}-]/gu,'-')}-Haftalik-Ders-Programi`;
    const reset=()=>{delete document.body.dataset.dpPrinting;document.title=oldTitle};
    window.addEventListener('afterprint',reset,{once:true});window.print();setTimeout(reset,1200);
  }
  function applyAutoDistribution(){
    if(!confirm('Mevcut yerleşimler değiştirilecek. Çift saatler aynı gün art arda yerleştirilir. Devam edilsin mi?'))return;
    try{data.lessons=scheduler.createDefaultSchedule(data.classes,data.teachers,data.targets)}catch(error){showToast(error.message||'Bu hedeflere uygun program üretilemedi.');return}
    const saved=persist();App.render();showToast(saved?`${data.lessons.length} ders art arda bloklar hâlinde dağıtıldı.`:'Program oluşturuldu ancak kaydedilemedi.');
  }
  function handleClick(event){
    const action=event.target.closest('[data-dp-action]');
    const edit=event.target.closest('[data-dp-edit]');
    const add=event.target.closest('[data-dp-add-day]');
    const close=event.target.closest('[data-dp-close]');
    if(close){close.closest('dialog')?.close();return}
    if(edit){openLesson(data.lessons.find(item=>item.id===edit.dataset.dpEdit));return}
    if(add){openLesson(null,{day:add.dataset.dpAddDay,period:Number(add.dataset.dpAddPeriod)});return}
    if(!action)return;
    switch(action.dataset.dpAction){
      case 'add':openLesson();break;
      case 'all':allClassesMode=!allClassesMode;App.render();break;
      case 'auto':applyAutoDistribution();break;
      case 'settings':openSettings();break;
      case 'csv':csvExport();break;
      case 'print':openPrint();break;
      case 'delete':{
        const id=$('#dp-lesson-id')?.value;if(!id)return;
        if(!confirm('Bu ders programdan silinsin mi?'))return;
        data.lessons=data.lessons.filter(item=>item.id!==id);const saved=persist();App.render();showToast(saved?'Ders programdan silindi.':'Silme uygulandı ancak kaydedilemedi.');break;
      }
    }
  }
  function handleSubmit(event){
    if(event.target.id==='dp-lesson-form'){
      event.preventDefault();
      const id=$('#dp-lesson-id').value;
      const candidate={id:id||safeId(),className:$('#dp-lesson-class').value,subject:$('#dp-lesson-subject').value,teacher:$('#dp-lesson-teacher').value.trim(),day:$('#dp-lesson-day').value,period:Number($('#dp-lesson-period').value)};
      const error=scheduler.validateLesson(data.lessons,candidate,id||null,data.targets);
      if(error){$('#dp-form-error').textContent=error;$('#dp-form-error').hidden=false;return}
      if(id)data.lessons=data.lessons.map(item=>item.id===id?candidate:item);else data.lessons.push(candidate);
      const saved=persist();App.render();showToast(saved?(id?'Ders güncellendi.':'Ders programa eklendi.'):'Değişiklik uygulandı ancak kaydedilemedi.');
    }
    if(event.target.id==='dp-settings-form'){
      event.preventDefault();
      const classLines=$('#dp-class-names').value.split(/\r?\n/).map(value=>value.trim()).filter(Boolean),classes=[...new Set(classLines)];
      const schoolYear=$('#dp-school-year').value.trim();
      const entries=[...document.querySelectorAll('[data-dp-teacher]')];
      const teachers=Object.fromEntries(scheduler.SUBJECTS.map(subject=>[subject,entries.filter(input=>input.dataset.dpTeacher===subject).map(input=>input.value.trim())]));
      const targets={...data.targets,sportPerClass:Number($('#dp-target-sport').value),englishPerClass:Number($('#dp-target-english').value),religionPerClass:Number($('#dp-target-religion').value)};
      if(!classes.length){showToast('En az bir sınıf adı girin.');return}
      if(classes.length!==classLines.length){showToast('Sınıf adları tekrar ediyor; her sınıf benzersiz olmalı.');return}
      if(!schoolYear){showToast('Eğitim-öğretim yılı boş bırakılamaz.');return}
      if(classes.length>40){showToast('En fazla 40 sınıf eklenebilir.');return}
      if(Object.values(teachers).some(names=>!names.length||names.some(name=>!name)||new Set(names.map(name=>name.toLocaleLowerCase('tr'))).size!==names.length)){showToast('Öğretmen adları boş veya aynı branşta tekrar ediyor.');return}
      if(Object.values(targets).filter(value=>typeof value==='number').some(value=>!Number.isInteger(value)||value<0||value>8)){showToast('Haftalık ders hedefleri 0–8 arasında tam sayı olmalı.');return}
      const oldClasses=data.classes,classMap=new Map();
      oldClasses.forEach(name=>{if(classes.includes(name))classMap.set(name,name)});
      const unmatchedOld=oldClasses.filter(name=>!classMap.has(name)),unmatchedNew=classes.filter(name=>!oldClasses.includes(name));
      if(unmatchedOld.length&&unmatchedOld.length===unmatchedNew.length)unmatchedOld.forEach((name,index)=>classMap.set(name,unmatchedNew[index]));
      const renamed=[...classMap].filter(([oldName,newName])=>oldName!==newName).length;
      const mapped=data.lessons.map(lesson=>classMap.has(lesson.className)?{...lesson,className:classMap.get(lesson.className)}:null).filter(Boolean);
      const dropped=data.lessons.length-mapped.length,next=[],teacherLoads=new Map();
      for(const lesson of mapped){
        const pool=teachers[lesson.subject]||[lesson.teacher],ordered=pool.slice().sort((a,b)=>(teacherLoads.get(a.toLocaleLowerCase('tr'))||0)-(teacherLoads.get(b.toLocaleLowerCase('tr'))||0));
        const preferred=pool.includes(lesson.teacher)?lesson.teacher:ordered[0],candidates=[preferred,...ordered.filter(name=>name!==preferred)];
        const available=candidates.find(name=>scheduler.findConflict(next,{...lesson,teacher:name})?.type!=='teacher');
        const assigned={...lesson,teacher:available||preferred};next.push(assigned);const key=assigned.teacher.toLocaleLowerCase('tr');teacherLoads.set(key,(teacherLoads.get(key)||0)+1);
      }
      for(let index=0;index<next.length;index++){
        const conflict=scheduler.findConflict(next.slice(0,index),next[index]);
        if(conflict){showToast(conflict.type==='teacher'?`${next[index].teacher} aynı saatte birden fazla sınıfta görünüyor.`:`${next[index].className} sınıfında aynı saate birden fazla ders denk geliyor.`);return}
      }
      data={...data,lessons:next,classes,schoolYear,teachers,targets};
      if(!classes.includes(selectedClass))selectedClass=classes.find(name=>next.some(item=>item.className===name))||classes[0]||'';
      const saved=persist();App.render();
      const notes=[];if(renamed)notes.push(`${renamed} sınıf adı değiştirildi; dersleri korundu`);if(dropped)notes.push(`${dropped} ders kaldırılan sınıflara ait olduğu için silindi`);
      showToast(saved?(notes.length?notes.join('. ')+'.':'Sınıf ve öğretmen ayarları kaydedildi.'):'Ayarlar uygulandı ancak kaydedilemedi.');
    }
  }
  function handleChange(event){
    if(event.target.id==='dp-class-filter'){selectedClass=event.target.value;App.render()}
    if(event.target.id==='dp-lesson-subject'){
      updateTeacherOptions();
      if(event.target.value==='Din Kültürü'&&!scheduler.RELIGION_DAYS.includes($('#dp-lesson-day').value))$('#dp-lesson-day').value=scheduler.RELIGION_DAYS[0];
    }
  }

  /* Excel / Word tablosundan toplu ders yapıştırma: Sınıf | Gün | Ders saati | Ders / Branş | Öğretmen */
  const DP_DAYS=['Pazartesi','Salı','Çarşamba','Perşembe','Cuma'];
  const dpNorm=s=>String(s??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^a-z0-9]/g,'');
  function dpDay(v){const n=dpNorm(v);if(!n)return '';const i=DP_DAYS.findIndex(d=>dpNorm(d).startsWith(n.slice(0,3)));if(i>=0)return DP_DAYS[i];const k=parseInt(n,10);return k>=1&&k<=5?DP_DAYS[k-1]:''}
  function dpPlan(rows){
    rows=rows.map(r=>r.map(x=>String(x??'').trim())).filter(r=>r.some(Boolean));
    const heads=(rows[0]||[]).map(dpNorm),find=(...k)=>heads.findIndex(h=>k.some(x=>h===x||h.includes(x)));
    let map={cls:find('sinif','sube'),day:find('gun'),per:find('dersSaati'.toLowerCase(),'saat','ders saati'.replace(' ','')),sub:find('brans','dersadi','ders'),tea:find('ogretmen')};
    if(map.per>=0&&map.per===map.sub)map.sub=heads.findIndex((h,i)=>i!==map.per&&(h.includes('brans')||h==='ders'||h.includes('dersadi')));
    const header=map.cls>=0&&map.day>=0&&map.tea>=0;
    if(header)rows.shift();else map={cls:0,day:1,per:2,sub:3,tea:4};
    const list=data.lessons.slice(),classes=data.classes.slice(),skipped=[];let added=0,replaced=0,newClasses=0;
    rows.forEach((r,i)=>{
      const cls=r[map.cls]||'',day=dpDay(r[map.day]),per=parseInt(String(r[map.per]||'').replace(/[^0-9]/g,''),10),sub=r[map.sub]||'',tea=r[map.tea]||'';
      if(!cls||!day||!(per>=1)||!sub||!tea){skipped.push(`${i+1}. satır: eksik veya tanınmayan bilgi`);return}
      const subj=(scheduler.SUBJECTS||[]).find(s=>dpNorm(s)===dpNorm(sub)||dpNorm(sub).startsWith(dpNorm(s).slice(0,4)));
      if(!subj){skipped.push(`${i+1}. satır: ders türü tanınmadı (${sub}); bu modül ${(scheduler.SUBJECTS||[]).join(' / ')} derslerini yönetir`);return}
      const idx=list.findIndex(x=>x.className===cls&&x.day===day&&Number(x.period)===per);const old=idx>=0?list.splice(idx,1)[0]:null;
      const cand={id:safeId(),className:cls,subject:subj,teacher:tea,day,period:per};
      const err=scheduler.validateLesson(list,cand,null,data.targets);
      if(err){if(old)list.splice(idx,0,old);skipped.push(`${i+1}. satır: ${err}`);return}
      list.push(cand);if(old)replaced++;else added++;
      if(!classes.includes(cls)){classes.push(cls);newClasses++}
    });
    return {list,classes,skipped,added,replaced,newClasses};
  }
  function dpApplyPaste(text){
    if(!scheduler||!data){App.toast('Ders programı henüz yüklenmedi.');return false}
    const raw=String(text||'').replace(/[\r\n]+$/,'');if(!raw.trim()){App.toast('Yapıştırılacak veri yok.');return false}
    const res=dpPlan(App.parseTSV(raw));
    if(!res.added&&!res.replaced){App.toast('Eklenebilir ders bulunamadı. '+(res.skipped[0]||''));return false}
    const msg=`${res.added} yeni ders eklenecek, ${res.replaced} ders güncellenecek${res.newClasses?`, ${res.newClasses} yeni sınıf açılacak`:''}.${res.skipped.length?`\n${res.skipped.length} satır atlanacak (örn. ${res.skipped[0]}).`:''}\nDevam edilsin mi?`;
    if(!confirm(msg))return false;
    data.lessons=res.list;data.classes=res.classes;const ok=persist();App.render();showToast(ok?`${res.added+res.replaced} ders işlendi.`:'Uygulandı ancak kaydedilemedi.');return true;
  }
  window.__dpApplyPaste=dpApplyPaste;
  document.addEventListener('click',e=>{if(!e.target.closest('[data-dp-action="paste"]'))return;
    document.getElementById('dp-paste-dlg')?.remove();const d=document.createElement('div');d.id='dp-paste-dlg';d.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:80;display:flex;align-items:center;justify-content:center;padding:1rem';
    d.innerHTML='<div role="dialog" style="background:#fff;border-radius:1rem;padding:1.25rem;width:100%;max-width:38rem"><h3 style="font-weight:700;margin-bottom:.25rem">Ders programı yapıştır</h3><p class="text-xs text-gray-500 mb-2">Excel veya Word tablosundan satırları kopyalayıp yapıştırın. Sütun sırası: <b>Sınıf · Gün · Ders saati · Ders (Spor / İngilizce / Din Kültürü) · Öğretmen</b>. Başlık satırı varsa otomatik tanınır. Aynı sınıf-gün-saatteki ders güncellenir; çakışan satırlar atlanır.</p><textarea rows="10" style="width:100%;border:1px solid #cbd5e1;border-radius:.6rem;padding:.5rem;font-size:.8rem;white-space:pre" placeholder="Verileri buraya yapıştırın…"></textarea><div style="display:flex;gap:.5rem;justify-content:flex-end;margin-top:1rem"><button type="button" class="dp-secondary" data-x>Vazgeç</button><button type="button" class="dp-primary" data-ok>Programa ekle</button></div></div>';
    document.body.appendChild(d);d.querySelector('textarea').focus();d.querySelector('[data-x]').onclick=()=>d.remove();d.querySelector('[data-ok]').onclick=()=>{if(dpApplyPaste(d.querySelector('textarea').value))d.remove()}});
  document.addEventListener('paste',e=>{if(App.cur!=='ders-plan')return;const el=e.target;if(el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable))return;
    const text=(e.clipboardData||window.clipboardData).getData('text');if(!/[\t\n\r]/.test(text.replace(/[\r\n]+$/,'')))return;e.preventDefault();dpApplyPaste(text)});
  document.addEventListener('click',handleClick);
  document.addEventListener('submit',handleSubmit);
  document.addEventListener('change',handleChange);
  import('./ders-plan/scheduler.mjs?v=11').then(module=>{
    scheduler=module;loadData();
    if(App.cur==='ders-plan')App.render();
  }).catch(error=>{console.error('Ders programı modülü yüklenemedi:',error);App.mods['ders-plan']=()=>`${App.head('Ders Programı','ders-plan')}<section class="dp-error">Ders programı şu anda yüklenemedi. Sayfayı yenileyip tekrar deneyin.</section>`;if(App.cur==='ders-plan')App.render()});
  window.addEventListener('afterprint',()=>{delete document.body.dataset.dpPrinting});
})();
