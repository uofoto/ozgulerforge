export const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
export const PERIODS = 6;
export const PERIOD_DURATION_MINUTES = 35;
export const BREAK_DURATION_MINUTES = 10;
export const FIRST_PERIOD_START_MINUTES = 13 * 60 + 20;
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
export const defaultClasses = () => [1,2,3,4].flatMap(grade => ['A','B','C','D','E','F'].map(section => `${grade}-${section}`));
export const defaultTeachers = () => ({ Spor: ['Spor öğretmeni'], İngilizce: ['İngilizce öğretmeni 1','İngilizce öğretmeni 2'], 'Din Kültürü': ['Din Kültürü öğretmeni'] });
export const defaultTargets = () => ({ englishGrades: [2,3,4], englishPerClass: 2, sportGrades: [3,4], sportPerClass: 2, religionGrades: [4], religionPerClass: 2 });
export function teacherPool(teachers, subject) {
  const pool = teachers?.[subject];
  return [...new Set((Array.isArray(pool) ? pool : pool ? [pool] : []).map(name => String(name).trim()).filter(Boolean))];
}
export function classGrade(className) {
  const match = String(className).trim().match(/^(\d+)(?:[-\s]|$)/);
  return match ? Number(match[1]) : null;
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
    if (lesson.teacher.trim().toLocaleLowerCase('tr') === candidate.teacher.trim().toLocaleLowerCase('tr')) return { type: 'teacher', lesson };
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
  if (candidate.subject === 'Din Kültürü' && !['Salı', 'Çarşamba'].includes(candidate.day)) return 'Din Kültürü dersleri yalnızca Salı veya Çarşamba günlerine konabilir.';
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
  distribute('Din Kültürü', targets.religionGrades, targets.religionPerClass, ['Salı', 'Çarşamba']);
  distribute('İngilizce', targets.englishGrades, targets.englishPerClass, DAYS);
  distribute('Spor', targets.sportGrades, targets.sportPerClass, DAYS);

  for (const item of pending) {
    let best = null;
    const teachersForSubject = teacherPool(teachers, item.subject);
    if (!teachersForSubject.length) throw new Error(`${item.subject} için öğretmen tanımlanmamış.`);
    for (const day of item.dayAllow) {
      for (let startPeriod = 1; startPeriod <= PERIODS - item.blockSize + 1; startPeriod++) {
        for (let teacherIndex = 0; teacherIndex < teachersForSubject.length; teacherIndex++) {
          const teacher = teachersForSubject[teacherIndex];
          const block = Array.from({ length: item.blockSize }, (_, offset) => ({
            className: item.className, subject: item.subject, teacher, day, period: startPeriod + offset,
          }));
          let conflictPenalty = 0;
          for (const candidate of block) for (const lesson of lessons) {
            if (lesson.day !== candidate.day || Number(lesson.period) !== candidate.period) continue;
            if (lesson.className === candidate.className) conflictPenalty += 100_000_000;
            if (lesson.teacher.trim().toLocaleLowerCase('tr') === candidate.teacher.trim().toLocaleLowerCase('tr')) conflictPenalty += 1_000_000;
          }
          const sameTeacherDay = lessons.filter(x => x.teacher === teacher && x.day === day).length;
          const sameTeacherWeek = lessons.filter(x => x.teacher === teacher).length;
          const sameClassDay = lessons.filter(x => x.className === item.className && x.day === day).length;
          const usedPeriods = block.reduce((sum, slot) => sum + lessons.filter(x => x.day === day && x.period === slot.period).length, 0);
          const dayOrder = DAYS.indexOf(day);
          const score = conflictPenalty + sameTeacherDay * 5 + sameTeacherWeek * .05 + sameClassDay * 3 + usedPeriods * .16 + startPeriod * .002 + dayOrder * .0001 + teacherIndex * .00001;
          if (!best || score < best.score) best = { block, score };
        }
      }
    }
    if (!best) throw new Error(`Ders yerleştirilemedi: ${item.className} ${item.subject}.`);
    for (const candidate of best.block) lessons.push({ id: `seed-${lessons.length + 1}`, ...candidate });
  }
  return lessons;
}
