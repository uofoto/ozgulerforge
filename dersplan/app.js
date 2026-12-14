import { DAYS, PERIODS, SUBJECTS, SUBJECT_COLORS, defaultClasses, defaultTeachers, defaultTargets, teacherPool, lessonTarget, createDefaultSchedule, findConflict, periodTime, retainInDayLessons, validateLesson } from './scheduler.mjs?v=8';

const STORAGE_KEY = 'dersplan-data-v1';
const $ = selector => document.querySelector(selector);
const els = {
  table: $('#schedule-table'), classFilter: $('#class-filter'), toast: $('#toast'),
  lessonDialog: $('#lesson-dialog'), settingsDialog: $('#settings-dialog'), form: $('#lesson-form'),
};
function normalizeTeachers(raw = {}) {
  const fallback = defaultTeachers();
  return Object.fromEntries(SUBJECTS.map(subject => {
    const names = teacherPool(raw, subject);
    if (subject === 'İngilizce') for (const name of fallback[subject]) if (names.length < 2 && !names.includes(name)) names.push(name);
    return [subject, names.length ? names : fallback[subject]];
  }));
}
function normalizeTargets(raw = {}) {
  const defaults = defaultTargets();
  if (!Array.isArray(raw.englishGrades) || !Array.isArray(raw.sportGrades) || !Array.isArray(raw.religionGrades)) return defaults;
  return { ...defaults, ...raw };
}
const defaultData = () => {
  const classes = defaultClasses();
  const teachers = defaultTeachers();
  const targets = defaultTargets();
  return { schoolYear: '2026–27', classes, teachers, targets, lessons: createDefaultSchedule(classes, teachers, targets) };
};
let data;
let needsMigration = false;
let discardedLegacyLessons = 0;
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && Array.isArray(saved.classes) && saved.teachers && Array.isArray(saved.lessons)) {
    const oldDefaults = [1,2,3,4].flatMap(grade => ['A','B','C'].map(section => `${grade}-${section}`));
    const hasOldDefaultClasses = saved.classes.length === oldDefaults.length && saved.classes.every((name, index) => name === oldDefaults[index]);
    const newDefaults = defaultClasses();
    const hasCurrentDefaultClasses = saved.classes.length === newDefaults.length && saved.classes.every((name, index) => name === newDefaults[index]);
    const hasSingleEnglishTeacher = !Array.isArray(saved.teachers['İngilizce']);
    const teachers = normalizeTeachers(saved.teachers);
    const targets = normalizeTargets(saved.targets);
    const hasOldTargetSchema = !Array.isArray(saved.targets?.englishGrades);
    const validLessons = retainInDayLessons(saved.lessons);
    if (hasOldDefaultClasses || (hasCurrentDefaultClasses && hasSingleEnglishTeacher) || hasOldTargetSchema) {
      const classes = hasOldDefaultClasses ? defaultClasses() : saved.classes;
      data = { ...saved, schoolYear: saved.schoolYear || '2026–27', classes, targets, teachers, lessons: createDefaultSchedule(classes, teachers, targets) };
      needsMigration = true;
    } else {
      discardedLegacyLessons = saved.lessons.length - validLessons.length;
      data = { ...saved, schoolYear: saved.schoolYear || '2026–27', teachers, targets, lessons: validLessons };
      needsMigration = discardedLegacyLessons > 0;
    }
  } else data = defaultData();
} catch { data = defaultData(); }
let toastTimer;
let installPrompt;
let allClassesMode = false;

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    $('#save-status').textContent = 'Bu cihazda kayıtlı';
    return true;
  } catch (error) {
    console.error('DersPlan kaydedilemedi:', error);
    $('#save-status').textContent = 'Kayıt yapılamadı';
    return false;
  }
}
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2300);
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function refreshSelectors() {
  const current = els.classFilter.value;
  const options = data.classes.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
  els.classFilter.innerHTML = options || '<option value="">Sınıf yok</option>';
  if (data.classes.includes(current)) els.classFilter.value = current;
  fillLessonSelectors();
}
function fillLessonSelectors() {
  const selectedClass = $('#lesson-class').value;
  $('#lesson-class').innerHTML = data.classes.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
  if (data.classes.includes(selectedClass)) $('#lesson-class').value = selectedClass;
  $('#lesson-subject').innerHTML = SUBJECTS.map(subject => `<option value="${escapeHtml(subject)}">${escapeHtml(subject)}</option>`).join('');
  $('#lesson-day').innerHTML = DAYS.map(day => `<option value="${day}">${day}</option>`).join('');
  $('#lesson-period').innerHTML = Array.from({ length: PERIODS }, (_, i) => `<option value="${i + 1}">${i + 1}. Ders saati · ${periodTime(i + 1)}</option>`).join('');
  updateTeacherOptions();
}
function updateTeacherOptions() {
  const subject = $('#lesson-subject').value;
  const current = $('#lesson-teacher').value;
  const names = teacherPool(data.teachers, subject);
  $('#lesson-teacher').innerHTML = names.map((name, index) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}${subject === 'İngilizce' ? ` · ${index + 1}. öğretmen` : ''}</option>`).join('');
  if (names.includes(current)) $('#lesson-teacher').value = current;
}
function renderAllClasses() {
  const table = $('#all-classes-table');
  const periodLabels = Array.from({ length: PERIODS }, (_, index) => `<span>${index + 1}. ders</span>`).join('');
  table.querySelector('thead').innerHTML = `<tr><th>ŞUBE</th>${DAYS.map(day => `<th><span class="overview-day-name">${day.toLocaleUpperCase('tr')}</span><span class="overview-period-labels">${periodLabels}</span></th>`).join('')}</tr>`;
  table.querySelector('tbody').innerHTML = data.classes.map(className => {
    const days = DAYS.map(day => {
      const slots = [];
      for (let period = 1; period <= PERIODS;) {
        const lesson = data.lessons.find(item => item.className === className && item.day === day && Number(item.period) === period);
        if (!lesson) {
          slots.push('<span class="overview-slot empty" aria-hidden="true"></span>');
          period++;
          continue;
        }
        const next = data.lessons.find(item => item.className === className && item.day === day && Number(item.period) === period + 1);
        const span = next && next.subject === lesson.subject && next.teacher === lesson.teacher ? 2 : 1;
        const kind = SUBJECT_COLORS[lesson.subject] || 'sport';
        const shortSubject = { İngilizce: 'İng.', 'Din Kültürü': 'Din', Spor: 'Spor' }[lesson.subject] || lesson.subject;
        const teacherInitials = lesson.teacher.split(/\s+/).map(part => part[0]).join('').slice(0, 4);
        const timeRange = span === 2 ? `${periodTime(period).split('–')[0]}–${periodTime(period + 1).split('–')[1]}` : periodTime(period);
        const title = `${lesson.subject} · ${lesson.teacher} · ${day} ${timeRange}`;
        slots.push(`<button class="overview-slot ${kind}" style="grid-column:span ${span}" title="${escapeHtml(title)}" data-edit="${escapeHtml(lesson.id)}"><strong>${escapeHtml(shortSubject)}</strong><small>${escapeHtml(teacherInitials)}</small></button>`);
        period += span;
      }
      return `<td><div class="overview-day-grid">${slots.join('')}</div></td>`;
    }).join('');
    return `<tr><th>${escapeHtml(className)}</th>${days}</tr>`;
  }).join('');
}
function render() {
  $('#school-year').textContent = data.schoolYear || '2026–27';
  refreshSelectors();
  const currentClass = els.classFilter.value || data.classes[0];
  const lessons = data.lessons.filter(lesson => lesson.className === currentClass);
  const thead = els.table.querySelector('thead');
  const tbody = els.table.querySelector('tbody');
  thead.innerHTML = `<tr><th>SAAT</th>${DAYS.map(day => `<th>${day.toLocaleUpperCase('tr')}</th>`).join('')}</tr>`;
  tbody.innerHTML = Array.from({ length: PERIODS }, (_, index) => {
    const period = index + 1;
    const cells = DAYS.map(day => {
      const lesson = lessons.find(item => item.day === day && Number(item.period) === period);
      if (!lesson) return `<td><button class="lesson-cell empty" data-add-day="${day}" data-add-period="${period}" aria-label="${escapeHtml(currentClass)} ${day} ${period}. saate ders ekle">＋</button></td>`;
      const kind = SUBJECT_COLORS[lesson.subject] || 'sport';
      return `<td><button class="lesson-cell ${kind}" data-edit="${escapeHtml(lesson.id)}" aria-label="${escapeHtml(lesson.subject)}, ${escapeHtml(lesson.teacher)}, düzenlemek için seç"><strong>${escapeHtml(lesson.subject)}</strong><small>${escapeHtml(lesson.teacher)}</small></button></td>`;
    }).join('');
    return `<tr><td><span class="period-label">${String(period).padStart(2, '0')}. DERS</span><span class="period-time">${periodTime(period)}</span></td>${cells}</tr>`;
  }).join('');
  const counts = Object.fromEntries(SUBJECTS.map(subject => [subject, data.lessons.filter(lesson => lesson.subject === subject).length]));
  $('#sport-count').textContent = counts.Spor;
  $('#english-count').textContent = counts.İngilizce;
  $('#religion-count').textContent = counts['Din Kültürü'];
  const englishTarget = lessonTarget(data.classes, data.targets.englishGrades, data.targets.englishPerClass);
  const sportTarget = lessonTarget(data.classes, data.targets.sportGrades, data.targets.sportPerClass);
  const religionTarget = lessonTarget(data.classes, data.targets.religionGrades, data.targets.religionPerClass);
  $('#sport-target-label').textContent = `3.–4. sınıf · ${data.targets.sportPerClass} / şube`;
  $('#sport-target').textContent = `/ ${sportTarget} ders saati`;
  $('#english-per-class').textContent = `${data.targets.englishPerClass} / şube · 2 öğretmen`;
  $('#english-target').textContent = `/ ${englishTarget} ders saati`;
  $('#religion-target').textContent = `/ ${religionTarget} ders saati`;
  $('#sport-progress').style.width = `${Math.min(100, counts.Spor / Math.max(1, sportTarget) * 100)}%`;
  $('#english-progress').style.width = `${Math.min(100, counts.İngilizce / Math.max(1, englishTarget) * 100)}%`;
  $('#religion-progress').style.width = `${Math.min(100, counts['Din Kültürü'] / Math.max(1, religionTarget) * 100)}%`;
  $('#week-total').textContent = data.lessons.length;
  $('#class-summary').textContent = allClassesMode
    ? `${data.classes.length} sınıf · 5 gün · ${PERIODS} ders saati · tüm şubeler`
    : `${data.classes.length} sınıf · 5 gün · ${PERIODS} ders saati · görüntülenen: ${currentClass || '—'}`;
  if (allClassesMode) renderAllClasses();
  $('.class-picker').hidden = allClassesMode;
  $('#add-lesson').hidden = allClassesMode;
  $('#add-lesson').disabled = data.classes.length === 0;
  $('#all-classes-button').disabled = data.classes.length === 0;
  $('#table-wrap').hidden = allClassesMode || data.classes.length === 0;
  $('#all-classes-wrap').hidden = !allClassesMode || data.classes.length === 0;
  $('#empty-note').hidden = allClassesMode || lessons.length > 0 || data.classes.length === 0;
  $('#schedule-table').hidden = data.classes.length === 0;
}

function openLesson(lesson = null, defaults = {}) {
  if (!data.classes.length) { showToast('Önce Ayarlar bölümünden bir sınıf ekleyin.'); return; }
  fillLessonSelectors();
  $('#dialog-title').textContent = lesson ? 'Dersi düzenle' : 'Ders ekle';
  $('#lesson-id').value = lesson?.id || '';
  $('#lesson-class').value = lesson?.className || els.classFilter.value || data.classes[0];
  $('#lesson-subject').value = lesson?.subject || 'İngilizce';
  updateTeacherOptions();
  $('#lesson-teacher').value = lesson?.teacher || teacherPool(data.teachers, $('#lesson-subject').value)[0];
  $('#lesson-day').value = lesson?.day || defaults.day || 'Pazartesi';
  $('#lesson-period').value = String(lesson?.period || defaults.period || 1);
  $('#delete-lesson').hidden = !lesson;
  $('#form-error').hidden = true;
  els.lessonDialog.showModal();
}

$('#class-filter').addEventListener('change', render);
$('#all-classes-button').addEventListener('click', () => {
  allClassesMode = !allClassesMode;
  $('#all-classes-button').setAttribute('aria-pressed', String(allClassesMode));
  $('#all-classes-button').querySelector('span').textContent = allClassesMode ? 'Tek sınıf' : 'Tüm sınıflar';
  render();
});
$('#add-lesson').addEventListener('click', () => openLesson());
$('#empty-add').addEventListener('click', () => openLesson());
$('#schedule-table').addEventListener('click', event => {
  const editButton = event.target.closest('[data-edit]');
  const addButton = event.target.closest('[data-add-day]');
  if (editButton) openLesson(data.lessons.find(lesson => lesson.id === editButton.dataset.edit));
  if (addButton) openLesson(null, { day: addButton.dataset.addDay, period: Number(addButton.dataset.addPeriod) });
});
$('#all-classes-table').addEventListener('click', event => {
  const editButton = event.target.closest('[data-edit]');
  if (editButton) openLesson(data.lessons.find(lesson => lesson.id === editButton.dataset.edit));
});
$('#lesson-subject').addEventListener('change', () => {
  updateTeacherOptions();
  if ($('#lesson-subject').value === 'Din Kültürü' && !['Salı', 'Çarşamba'].includes($('#lesson-day').value)) $('#lesson-day').value = 'Salı';
});
$('#lesson-form').addEventListener('submit', event => {
  event.preventDefault();
  const id = $('#lesson-id').value;
  const candidate = {
    id: id || `lesson-${globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`}`, 
    className: $('#lesson-class').value,
    subject: $('#lesson-subject').value,
    teacher: $('#lesson-teacher').value.trim(),
    day: $('#lesson-day').value,
    period: Number($('#lesson-period').value),
  };
  const error = validateLesson(data.lessons, candidate, id || null);
  if (error) {
    $('#form-error').textContent = error;
    $('#form-error').hidden = false;
    return;
  }
  if (id) data.lessons = data.lessons.map(lesson => lesson.id === id ? candidate : lesson);
  else data.lessons.push(candidate);
  const saved = persist(); render(); els.lessonDialog.close();
  showToast(saved ? (id ? 'Ders güncellendi.' : 'Ders programa eklendi.') : 'Değişiklik uygulandı ancak kaydedilemedi. CSV dışa aktarma ile yedekleyin.');
});
$('#delete-lesson').addEventListener('click', () => {
  const id = $('#lesson-id').value;
  data.lessons = data.lessons.filter(lesson => lesson.id !== id);
  const saved = persist(); render(); els.lessonDialog.close();
  showToast(saved ? 'Ders programdan silindi.' : 'Silme işlemi bu oturumda uygulandı ancak kaydedilemedi.');
});

$('#settings-button').addEventListener('click', openSettings);
function openSettings() {
  $('#school-year-input').value = data.schoolYear || '2026–27';
  $('#class-names').value = data.classes.join('\n');
  $('#teacher-fields').innerHTML = SUBJECTS.flatMap(subject => teacherPool(data.teachers, subject).map((name, index) => `<label class="teacher-setting"><span>${escapeHtml(subject)} öğretmeni${subject === 'İngilizce' ? ` ${index + 1}` : ''}</span><input data-teacher-subject="${escapeHtml(subject)}" data-teacher-index="${index}" value="${escapeHtml(name)}" required maxlength="60"></label>`)).join('');
  $('#target-sport').value = data.targets.sportPerClass;
  $('#target-english').value = data.targets.englishPerClass;
  $('#target-religion').value = data.targets.religionPerClass;
  els.settingsDialog.showModal();
}
$('#settings-form').addEventListener('submit', event => {
  event.preventDefault();
  const classLines = $('#class-names').value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const classes = [...new Set(classLines)];
  const schoolYear = $('#school-year-input').value.trim();
  const teacherEntries = [...document.querySelectorAll('[data-teacher-subject]')];
  const teachers = Object.fromEntries(SUBJECTS.map(subject => [subject, teacherEntries.filter(input => input.dataset.teacherSubject === subject).map(input => input.value.trim())]));
  const targets = { ...data.targets, sportPerClass: Number($('#target-sport').value), englishPerClass: Number($('#target-english').value), religionPerClass: Number($('#target-religion').value) };
  if (!classes.length) { showToast('En az bir sınıf adı girin.'); return; }
  if (classes.length !== classLines.length) { showToast('Aynı sınıf adı birden fazla kez yazılmış. Her sınıf adı benzersiz olmalı.'); return; }
  if (!schoolYear) { showToast('Eğitim-öğretim yılı boş bırakılamaz.'); return; }
  if (classes.length > 40) { showToast('En fazla 40 sınıf eklenebilir.'); return; }
  if (Object.values(teachers).some(names => !names.length || names.some(name => !name) || new Set(names.map(name => name.toLocaleLowerCase('tr'))).size !== names.length)) { showToast('Öğretmen adları boş veya aynı branşta tekrar ediyor.'); return; }
  const targetValues = [targets.sportPerClass, targets.englishPerClass, targets.religionPerClass];
  if (targetValues.some(value => !Number.isInteger(value) || value < 0 || value > 8)) { showToast('Haftalık ders hedefleri 0–8 arasında tam sayı olmalı.'); return; }
  const oldClasses = data.classes;
  const classMap = new Map();
  oldClasses.forEach(oldName => { if (classes.includes(oldName)) classMap.set(oldName, oldName); });
  const unmatchedOld = oldClasses.filter(oldName => !classMap.has(oldName));
  const unmatchedNew = classes.filter(newName => !oldClasses.includes(newName));
  // Önce birebir eşleşmeleri koru; yalnızca sayıları eşitse kalanları yeniden
  // adlandırma olarak eşleştir. Böylece sınıf listesinin sıralanması kayıtları taşımaz.
  if (unmatchedOld.length && unmatchedOld.length === unmatchedNew.length) {
    unmatchedOld.forEach((oldName, index) => classMap.set(oldName, unmatchedNew[index]));
  }
  const renamedCount = [...classMap].filter(([oldName, newName]) => oldName !== newName).length;
  const mappedLessons = data.lessons.map(lesson => classMap.has(lesson.className) ? { ...lesson, className: classMap.get(lesson.className) } : null).filter(Boolean);
  const droppedCount = data.lessons.length - mappedLessons.length;
  const nextLessons = [];
  const teacherLoads = new Map();
  for (const lesson of mappedLessons) {
    const pool = teachers[lesson.subject] || [lesson.teacher];
    const orderedPool = pool.slice().sort((a, b) => (teacherLoads.get(a.toLocaleLowerCase('tr')) || 0) - (teacherLoads.get(b.toLocaleLowerCase('tr')) || 0));
    const preferred = pool.includes(lesson.teacher) ? lesson.teacher : orderedPool[0];
    const candidates = [preferred, ...orderedPool.filter(name => name !== preferred)];
    const available = candidates.find(name => findConflict(nextLessons, { ...lesson, teacher: name })?.type !== 'teacher');
    const assigned = { ...lesson, teacher: available || preferred };
    nextLessons.push(assigned);
    const loadKey = assigned.teacher.toLocaleLowerCase('tr');
    teacherLoads.set(loadKey, (teacherLoads.get(loadKey) || 0) + 1);
  }
  for (let index = 0; index < nextLessons.length; index++) {
    const collision = findConflict(nextLessons.slice(0, index), nextLessons[index]);
    if (collision) { showToast(collision.type === 'teacher' ? `${nextLessons[index].teacher} aynı saatte birden fazla sınıfta görünüyor.` : `${nextLessons[index].className} sınıfında aynı saate birden fazla ders denk geliyor.`); return; }
  }
  data.lessons = nextLessons;
  data.classes = classes;
  data.schoolYear = schoolYear;
  data.teachers = teachers;
  data.targets = targets;
  const saved = persist();
  render(); els.settingsDialog.close();
  const notices = [];
  if (renamedCount) notices.push(`${renamedCount} sınıf adı değiştirildi; dersleri korundu`);
  if (droppedCount) notices.push(`${droppedCount} ders, kaldırılan sınıflara ait olduğu için silindi`);
  showToast(saved ? (notices.length ? notices.join('. ') + '.' : 'Sınıf ve öğretmen ayarları kaydedildi.') : 'Ayarlar uygulandı ancak kaydedilemedi. CSV dışa aktarma ile yedekleyin.');
});

document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
$('#auto-distribute').addEventListener('click', () => {
  if (!confirm('Mevcut yerleşimler değiştirilecek. İki saatlik dersler aynı gün art arda yerleştirilecek; gerektiğinde öğretmen çakışması olabilir. Devam edilsin mi?')) return;
  try { data.lessons = createDefaultSchedule(data.classes, data.teachers, data.targets); }
  catch (error) { showToast(error.message || 'Bu hedeflere uygun program üretilemedi.'); return; }
  const saved = persist(); render();
  showToast(saved ? `${data.lessons.length} ders ardışık bloklar hâlinde dağıtıldı.` : 'Program oluşturuldu ancak kaydedilemedi. CSV dışa aktarma ile yedekleyin.');
});
$('#pdf-export-button').addEventListener('click', () => {
  const className = allClassesMode ? 'Tüm sınıflar' : els.classFilter.value || data.classes[0];
  if (!className) { showToast('PDF oluşturmak için önce bir sınıf ekleyin.'); return; }
  $('#print-class-name').textContent = `${className} · Haftalık ders programı`;
  const previousTitle = document.title;
  document.title = `DersPlan-${(allClassesMode ? 'Tum-Siniflar' : className).replace(/[^\p{L}\p{N}-]/gu, '-')}-Haftalik-Program`;
  window.addEventListener('afterprint', () => { document.title = previousTitle; }, { once: true });
  window.print();
});
$('#export-button').addEventListener('click', () => {
  const rows = [['Sınıf','Gün','Ders saati','Branş','Öğretmen'], ...data.lessons.slice().sort((a,b) => DAYS.indexOf(a.day)-DAYS.indexOf(b.day) || a.period-b.period || a.className.localeCompare(b.className,'tr')).map(item => [item.className,item.day,item.period,item.subject,item.teacher])];
  const csv = '\ufeff' + rows.map(row => row.map(value => `"${String(value).replaceAll('"','""')}"`).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'dersplan-haftalik-program.csv'; document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('CSV programı indirildi.');
});
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; $('#install-button').hidden = false; });
$('#install-button').addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('#install-button').hidden = true; });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(error => console.warn('PWA worker yüklenemedi', error));
render();
if (needsMigration) persist();
if (discardedLegacyLessons) showToast(`${discardedLegacyLessons} eski ders 6 saat sınırını aştığı için kaldırıldı. Eksikleri otomatik dağıtmayla tamamlayabilirsiniz.`);
