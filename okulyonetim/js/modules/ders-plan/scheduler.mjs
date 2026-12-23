export const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
// Okula özel değerler okul verisi dosyasından gelir (bkz. js/okul-ayar.js); aşağıdakiler yalnızca nötr varsayılanlardır.
const CONFIG = globalThis.OKUL?.dersProgrami ?? {};
const CLASSES = globalThis.OKUL?.siniflar?.dersProgrami ?? [];
const whole = (value, fallback, min, max) => (Number.isInteger(value) && value >= min && value <= max ? value : fallback);
const clock = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/.exec(String(CONFIG.ilkDers ?? ''));
export const PERIODS = whole(CONFIG.dersSayisi, 6, 1, 12);
export const PERIOD_DURATION_MINUTES = whole(CONFIG.dersSuresi, 40, 10, 120);
export const BREAK_DURATION_MINUTES = whole(CONFIG.teneffus, 10, 0, 60);
export const FIRST_PERIOD_START_MINUTES = clock ? Number(clock[1]) * 60 + Number(clock[2]) : 9 * 60;
export function periodTime(period) {
  const start = FIRST_PERIOD_START_MINUTES + (period - 1) * (PERIOD_DURATION_MINUTES + BREAK_DURATION_MINUTES);
  const end = start + PERIOD_DURATION_MINUTES;
  const format = minutes => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  return `${format(start)}–${format(end)}`;
}
export function retainInDayLessons(lessons) {
  return lessons.filter(lesson => Number.isInteger(Number(lesson?.period)) && Number(lesson.period) >= 1 && Number(lesson.period) <= PERIODS);
}
export const SUBJECTS = ['Spor', 'İngilizce', 'Din Kültürü'];
export const SUBJECT_COLORS = { Spor: 'sport', İngilizce: 'english', 'Din Kültürü': 'religion' };
export const defaultClasses = () => [...CLASSES];
const FALLBACK_TEACHERS = { Spor: ['Spor öğretmeni'], İngilizce: ['İngilizce öğretmeni 1','İngilizce öğretmeni 2'], 'Din Kültürü': ['Din Kültürü öğretmeni'] };
export const defaultTeachers = () => Object.fromEntries(Object.entries(FALLBACK_TEACHERS).map(([subject, names]) => {
  const own = teacherPool(CONFIG.ogretmenler, subject);
  return [subject, own.length ? own : [...names]];
}));
const allowedReligionDays = DAYS.filter(day => CONFIG.dinGunleri?.includes(day));
export const RELIGION_DAYS = allowedReligionDays.length ? allowedReligionDays : DAYS;
export const defaultTargets = () => ({ englishGrades: [2,3,4], englishPerClass: 2, sportGrades: [3,4], sportPerClass: 2, religionGrades: [4], religionPerClass: 2, ...(CONFIG.hedefler ?? {}) });
export function teacherPool(teachers, subject) {
  const pool = teachers?.[subject];
  return [...new Set((Array.isArray(pool) ? pool : pool ? [pool] : []).map(name => String(name).trim()).filter(Boolean))];
}
export function classGrade(className) {
  const normalized = String(className).trim().toLocaleLowerCase('tr');
  const numeric = normalized.match(/^(\d+)(?:[.\s-]|$)/);
  if (numeric) return Number(numeric[1]);
  const words = { birinci: 1, bir: 1, ikinci: 2, iki: 2, üçüncü: 3, üç: 3, dördüncü: 4, dört: 4 };
  const word = normalized.match(/^(birinci|bir|ikinci|iki|üçüncü|üç|dördüncü|dört)(?:[.\s-]|$)/);
  return word ? words[word[1]] : null;
}
export function classesForGrades(classes, grades) {
  return classes.filter(className => { const grade = classGrade(className); return grade === null || grades.includes(grade); });
}
export function lessonTarget(classes, grades, perClass) { return classesForGrades(classes, grades).length * perClass; }

export function findConflict(lessons, candidate, excludeId = null) {
  for (const lesson of lessons) {
    if (lesson.id === excludeId) continue;
    if (lesson.day !== candidate.day || Number(lesson.period) !== Number(candidate.period)) continue;
    if (lesson.className === candidate.className) return { type: 'class', lesson };
    const existingTeacher = String(lesson.teacher || '').trim().toLocaleLowerCase('tr');
    const candidateTeacher = String(candidate.teacher || '').trim().toLocaleLowerCase('tr');
    if (existingTeacher && candidateTeacher && existingTeacher === candidateTeacher) return { type: 'teacher', lesson };
  }
  return null;
}

export function validateLesson(lessons, candidate, excludeId = null, targets = defaultTargets()) {
  if (!candidate.className?.trim() || !candidate.teacher?.trim() || !SUBJECTS.includes(candidate.subject)) return 'Sınıf, ders ve öğretmen seçin.';
  if (!DAYS.includes(candidate.day) || !Number.isInteger(Number(candidate.period)) || Number(candidate.period) < 1 || Number(candidate.period) > PERIODS) return 'Gün veya ders saati geçersiz.';
  const gradeRules = { Spor: targets.sportGrades, İngilizce: targets.englishGrades, 'Din Kültürü': targets.religionGrades };
  const grade = classGrade(candidate.className);
  if (grade !== null && !gradeRules[candidate.subject].includes(grade)) {
    const allowed = gradeRules[candidate.subject].map(value => `${value}. sınıf`).join(', ');
    return `${candidate.subject} dersi yalnızca ${allowed} şubelerine verilebilir.`;
  }
  if (candidate.subject === 'Din Kültürü' && !RELIGION_DAYS.includes(candidate.day)) return `Din Kültürü dersleri yalnızca ${RELIGION_DAYS.join(' veya ')} günlerine konabilir.`;
  const conflict = findConflict(lessons, candidate, excludeId);
  if (conflict?.type === 'class') return `${candidate.className} sınıfı ${candidate.day} ${candidate.period}. saatte zaten başka bir derste.`;
  if (conflict?.type === 'teacher') return `${candidate.teacher} bu saatte ${conflict.lesson.className} sınıfında derste.`;
  return null;
}

export function createDefaultSchedule(classes = defaultClasses(), teachers = defaultTeachers(), targets = defaultTargets()) {
  const lessons = [];
  const pending = [];
  const distribute = (subject, grades, perClass, dayAllow) => {
    for (const className of classesForGrades(classes, grades)) {
      let remaining = perClass;
      while (remaining > 0) {
        const blockSize = Math.min(2, remaining);
        pending.push({ className, subject, dayAllow, blockSize });
        remaining -= blockSize;
      }
    }
  };
  // Dar gün kısıtına sahip çift ders bloklarını önce yerleştir.
  distribute('Din Kültürü', targets.religionGrades, targets.religionPerClass, RELIGION_DAYS);
  distribute('İngilizce', targets.englishGrades, targets.englishPerClass, DAYS);
  distribute('Spor', targets.sportGrades, targets.sportPerClass, DAYS);

  // Yerleşim sırasında doluluk ve yük sayaçlarını tutarak her aday için
  // bütün programı tekrar taramak yerine sabit zamanlı sorgular kullan.
  const classSlot = new Set();
  const teacherSlot = new Set();
  const teacherDayCount = new Map();
  const teacherWeekCount = new Map();
  const classDayCount = new Map();
  const dayPeriodCount = new Map();
  const key = (...parts) => parts.join('\u0000');
  const addCount = (map, mapKey, amount = 1) => map.set(mapKey, (map.get(mapKey) || 0) + amount);

  for (const item of pending) {
    let best = null;
    const teachersForSubject = teacherPool(teachers, item.subject);
    if (!teachersForSubject.length) throw new Error(`${item.subject} için öğretmen tanımlanmamış.`);
    for (const day of item.dayAllow) {
      for (let startPeriod = 1; startPeriod <= PERIODS - item.blockSize + 1; startPeriod++) {
        for (let teacherIndex = 0; teacherIndex < teachersForSubject.length; teacherIndex++) {
          const teacher = teachersForSubject[teacherIndex];
          const teacherKey = teacher.trim().toLocaleLowerCase('tr');
          const block = Array.from({ length: item.blockSize }, (_, offset) => ({
            className: item.className, subject: item.subject, teacher, day, period: startPeriod + offset,
          }));
          let conflictPenalty = 0;
          let usedPeriods = 0;
          for (const slot of block) {
            if (classSlot.has(key(slot.className, slot.day, slot.period))) conflictPenalty += 100_000_000;
            if (teacherSlot.has(key(teacherKey, slot.day, slot.period))) conflictPenalty += 1_000_000;
            usedPeriods += dayPeriodCount.get(key(day, slot.period)) || 0;
          }
          const sameTeacherDay = teacherDayCount.get(key(teacherKey, day)) || 0;
          const sameTeacherWeek = teacherWeekCount.get(teacherKey) || 0;
          const sameClassDay = classDayCount.get(key(item.className, day)) || 0;
          const dayOrder = DAYS.indexOf(day);
          const score = conflictPenalty + sameTeacherDay * 5 + sameTeacherWeek * .05 + sameClassDay * 3 + usedPeriods * .16 + startPeriod * .002 + dayOrder * .0001 + teacherIndex * .00001;
          if (!best || score < best.score) best = { block, score };
        }
      }
    }
    if (!best) throw new Error(`Ders yerleştirilemedi: ${item.className} ${item.subject}.`);
    for (const candidate of best.block) {
      lessons.push({ id: `seed-${lessons.length + 1}`, ...candidate });
      const teacherKey = candidate.teacher.trim().toLocaleLowerCase('tr');
      classSlot.add(key(candidate.className, candidate.day, candidate.period));
      teacherSlot.add(key(teacherKey, candidate.day, candidate.period));
      addCount(teacherDayCount, key(teacherKey, candidate.day));
      addCount(teacherWeekCount, teacherKey);
      addCount(classDayCount, key(candidate.className, candidate.day));
      addCount(dayPeriodCount, key(candidate.day, candidate.period));
    }
  }
  return lessons;
}
