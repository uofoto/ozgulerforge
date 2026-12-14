export const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
export const PERIODS = 10;
export const SUBJECTS = ['Spor', 'İngilizce', 'Din Kültürü'];
export const SUBJECT_COLORS = { Spor: 'sport', İngilizce: 'english', 'Din Kültürü': 'religion' };
export const defaultClasses = () => [1,2,3,4].flatMap(grade => ['A','B','C','D','E','F'].map(section => `${grade}-${section}`));
export const defaultTeachers = () => ({ Spor: 'Spor öğretmeni', İngilizce: 'İngilizce öğretmeni', 'Din Kültürü': 'Din Kültürü öğretmeni' });
export const defaultTargets = () => ({ sportWeekly: 24, sportDaily: 5, englishPerClass: 2, religionWeekly: 12 });

export function findConflict(lessons, candidate, excludeId = null) {
  for (const lesson of lessons) {
    if (lesson.id === excludeId) continue;
    if (lesson.day !== candidate.day || Number(lesson.period) !== Number(candidate.period)) continue;
    if (lesson.className === candidate.className) return { type: 'class', lesson };
    if (lesson.teacher.trim().toLocaleLowerCase('tr') === candidate.teacher.trim().toLocaleLowerCase('tr')) return { type: 'teacher', lesson };
  }
  return null;
}

export function validateLesson(lessons, candidate, excludeId = null) {
  if (!candidate.className?.trim() || !candidate.teacher?.trim() || !SUBJECTS.includes(candidate.subject)) return 'Sınıf, ders ve öğretmen seçin.';
  if (!DAYS.includes(candidate.day) || !Number.isInteger(Number(candidate.period)) || Number(candidate.period) < 1 || Number(candidate.period) > PERIODS) return 'Gün veya ders saati geçersiz.';
  if (candidate.subject === 'Din Kültürü' && !['Salı', 'Çarşamba'].includes(candidate.day)) return 'Din Kültürü dersleri yalnızca Salı veya Çarşamba günlerine konabilir.';
  const conflict = findConflict(lessons, candidate, excludeId);
  if (conflict?.type === 'class') return `${candidate.className} sınıfı ${candidate.day} ${candidate.period}. saatte zaten başka bir derste.`;
  if (conflict?.type === 'teacher') return `${candidate.teacher} bu saatte ${conflict.lesson.className} sınıfında derste.`;
  return null;
}

export function createDefaultSchedule(classes = defaultClasses(), teachers = defaultTeachers(), targets = defaultTargets()) {
  const lessons = [];
  const pending = [];
  const distribute = (subject, total, dayAllow) => {
    const base = Math.floor(total / Math.max(1, classes.length));
    const remainder = total % Math.max(1, classes.length);
    const counts = classes.map((_, index) => base + (index < remainder ? 1 : 0));
    for (let round = 0; round < Math.max(0, ...counts); round++) {
      classes.forEach((className, index) => { if (round < counts[index]) pending.push({ className, subject, dayAllow }); });
    }
  };
  distribute('İngilizce', targets.englishPerClass * classes.length, DAYS);
  distribute('Spor', targets.sportWeekly, DAYS);
  distribute('Din Kültürü', targets.religionWeekly, ['Salı', 'Çarşamba']);
  // Keep Sport at its weekday targets first: 24 weekly vs 5/day yields 5,5,5,5,4.
  for (const item of pending) {
    let best = null;
    for (const day of item.dayAllow) {
      for (let period = 1; period <= PERIODS; period++) {
        const candidate = { className: item.className, subject: item.subject, teacher: teachers[item.subject], day, period };
        if (findConflict(lessons, candidate)) continue;
        const sameTeacherDay = lessons.filter(x => x.teacher === candidate.teacher && x.day === day).length;
        const sameClassDay = lessons.filter(x => x.className === candidate.className && x.day === day).length;
        const usedPeriod = lessons.filter(x => x.day === day && x.period === period).length;
        const dayOrder = DAYS.indexOf(day);
        const sportTargetForDay = Math.max(0, Math.min(targets.sportDaily, targets.sportWeekly - dayOrder * targets.sportDaily));
        const sportOverTarget = item.subject === 'Spor' && sameTeacherDay >= sportTargetForDay ? 12 : 0;
        const score = sameTeacherDay * 5 + sportOverTarget + sameClassDay * 3 + usedPeriod * .16 + period * .002 + dayOrder * .0001;
        if (!best || score < best.score) best = { candidate, score };
      }
    }
    if (!best) throw new Error(`Ders yerleştirilemedi: ${item.className} ${item.subject}`);
    lessons.push({ id: `seed-${lessons.length + 1}`, ...best.candidate });
  }
  return lessons;
}
