import test from 'node:test';
import assert from 'node:assert/strict';
// Testler örnek bir okul ayarıyla çalışır; ayar, modül yüklenmeden önce tanımlanmalı.
globalThis.OKUL = {
  siniflar: { dersProgrami: [1,2,3,4].flatMap(g => [...'ABCDEF'].map(s => `${g}-${s}`)) },
  dersProgrami: { ilkDers: '13:20', dersSuresi: 35, teneffus: 10, dersSayisi: 6, dinGunleri: ['Salı','Çarşamba'] },
};
const { classGrade, createDefaultSchedule, defaultClasses, defaultTeachers, defaultTargets, findConflict, PERIODS, periodTime, retainInDayLessons, validateLesson } = await import('./scheduler.mjs');

test('default weekly schedule observes grade scopes and exact weekly totals', () => {
  const lessons = createDefaultSchedule();
  const classes = defaultClasses();
  assert.equal(classes.length, 24);
  assert.equal(PERIODS, 6);
  assert.equal(periodTime(1), '13:20–13:55');
  assert.equal(periodTime(2), '14:05–14:40');
  assert.equal(periodTime(6), '17:05–17:40');
  assert.deepEqual(classes.slice(0, 6), ['1-A','1-B','1-C','1-D','1-E','1-F']);
  assert.deepEqual(classes.slice(-6), ['4-A','4-B','4-C','4-D','4-E','4-F']);
  assert.equal(lessons.length, 72);
  assert.equal(lessons.filter(x => x.subject === 'İngilizce').length, 36);
  assert.equal(lessons.filter(x => x.subject === 'Spor').length, 24);
  assert.equal(lessons.filter(x => x.subject === 'Din Kültürü').length, 12);
  const englishTeachers = defaultTeachers().İngilizce;
  assert.deepEqual(englishTeachers.map(teacher => lessons.filter(x => x.subject === 'İngilizce' && x.teacher === teacher).length), [18, 18]);
  for (const className of classes) {
    const grade = Number(className[0]);
    assert.equal(lessons.filter(x => x.className === className && x.subject === 'İngilizce').length, grade === 1 ? 0 : 2);
    assert.equal(lessons.filter(x => x.className === className && x.subject === 'Spor').length, grade >= 3 ? 2 : 0);
    assert.equal(lessons.filter(x => x.className === className && x.subject === 'Din Kültürü').length, grade === 4 ? 2 : 0);
  }
  for (const className of classes) for (const subject of ['İngilizce', 'Spor', 'Din Kültürü']) {
    const pair = lessons.filter(x => x.className === className && x.subject === subject);
    if (pair.length !== 2) continue;
    assert.equal(pair[0].day, pair[1].day, `${className} ${subject} iki saati aynı gün olmalı`);
    assert.equal(Math.abs(pair[0].period - pair[1].period), 1, `${className} ${subject} saatleri art arda olmalı`);
  }
  assert.ok(lessons.filter(x => x.subject === 'Din Kültürü').every(x => ['Salı','Çarşamba'].includes(x.day)));
  assert.equal(lessons.filter(x => x.subject === 'Din Kültürü' && x.day === 'Salı').length, 6);
  assert.equal(lessons.filter(x => x.subject === 'Din Kültürü' && x.day === 'Çarşamba').length, 6);
});

test('generated schedule never overlaps a class or teacher', () => {
  const lessons = createDefaultSchedule();
  for (let i = 0; i < lessons.length; i++) for (let j = i + 1; j < lessons.length; j++) {
    const a = lessons[i], b = lessons[j];
    if (a.day !== b.day || a.period !== b.period) continue;
    assert.notEqual(a.className, b.className, `${a.className} duplicate at ${a.day} ${a.period}`);
    assert.notEqual(a.teacher, b.teacher, `${a.teacher} duplicate at ${a.day} ${a.period}`);
  }
});

test('six-period migration retains in-day lessons and removes out-of-range old slots', () => {
  const lessons = [1, 6, 7, 8, 0].map(period => ({ period }));
  assert.deepEqual(retainInDayLessons(lessons), [{ period: 1 }, { period: 6 }]);
});

test('validator rejects out-of-scope lessons, catches collisions and restricts religion days', () => {
  const lessons = [{ id: 'a', className: '3-A', subject: 'Spor', teacher: 'Bora', day: 'Pazartesi', period: 1 }];
  assert.match(validateLesson(lessons, { className: '3-A', subject: 'Spor', teacher: 'Ada', day: 'Pazartesi', period: 1 }), /zaten başka bir derste/);
  assert.match(validateLesson(lessons, { className: '3-B', subject: 'Spor', teacher: 'Bora', day: 'Pazartesi', period: 1 }), /bu saatte/);
  assert.match(validateLesson([], { className: '1-B', subject: 'İngilizce', teacher: 'İngilizce', day: 'Salı', period: 2 }), /yalnızca 2\. sınıf, 3\. sınıf, 4\. sınıf/);
  assert.match(validateLesson([], { className: '2-B', subject: 'Spor', teacher: 'Spor', day: 'Salı', period: 2 }), /yalnızca 3\. sınıf, 4\. sınıf/);
  assert.match(validateLesson([], { className: '3-B', subject: 'Din Kültürü', teacher: 'Din', day: 'Salı', period: 2 }), /yalnızca 4\. sınıf/);
  assert.match(validateLesson([], { className: '4-B', subject: 'Din Kültürü', teacher: 'Din', day: 'Cuma', period: 2 }), /Salı veya Çarşamba/);
  assert.match(validateLesson([], { className: '4-B', subject: 'Din Kültürü', teacher: 'Din', day: 'Salı', period: PERIODS + 1 }), /Gün veya ders saati geçersiz/);
  assert.equal(validateLesson(lessons, { id: 'a', className: '3-A', subject: 'Spor', teacher: 'Bora', day: 'Pazartesi', period: 1 }, 'a'), null);
});

test('custom class lists work with teacher pools and per-class subject targets', () => {
  const classes = ['A','B'];
  const teachers = { Spor: ['Öğretmen S'], İngilizce: ['Öğretmen İ1', 'Öğretmen İ2'], 'Din Kültürü': ['Öğretmen D'] };
  const lessons = createDefaultSchedule(classes, teachers);
  assert.equal(lessons.length, 12);
  assert.ok(lessons.every(x => classes.includes(x.className) && teachers[x.subject].includes(x.teacher)));
  assert.equal(lessons.filter(x => x.subject === 'Spor').length, 4);
  assert.equal(lessons.filter(x => x.subject === 'İngilizce').length, 4);
  assert.equal(lessons.filter(x => x.subject === 'Din Kültürü').length, 4);
  assert.equal(findConflict(lessons, { ...lessons[0] }, lessons[0].id), null);
});

test('user-configured per-class targets are distributed without collisions', () => {
  const targets = { ...defaultTargets(), sportPerClass: 1, englishPerClass: 1, religionPerClass: 1 };
  const lessons = createDefaultSchedule(defaultClasses(), defaultTeachers(), targets);
  assert.equal(lessons.filter(x => x.subject === 'Spor').length, 12);
  assert.equal(lessons.filter(x => x.subject === 'İngilizce').length, 18);
  assert.equal(lessons.filter(x => x.subject === 'Din Kültürü').length, 6);
  for (let i = 0; i < lessons.length; i++) for (let j = i + 1; j < lessons.length; j++) {
    const a = lessons[i], b = lessons[j];
    if (a.day !== b.day || a.period !== b.period) continue;
    assert.notEqual(a.className, b.className);
    assert.notEqual(a.teacher, b.teacher);
  }
});

test('when configured loads exceed a specialist teacher capacity, the generator preserves consecutive pairs and may report teacher overlaps', () => {
  const targets = { ...defaultTargets(), sportPerClass: 8, englishPerClass: 8, religionPerClass: 8 };
  const lessons = createDefaultSchedule(defaultClasses(), defaultTeachers(), targets);
  assert.equal(lessons.length, 288);
  for (const className of defaultClasses()) for (const subject of ['İngilizce', 'Spor', 'Din Kültürü']) {
    const pairs = lessons.filter(x => x.className === className && x.subject === subject);
    for (let index = 0; index < pairs.length; index += 2) {
      assert.equal(pairs[index].day, pairs[index + 1].day);
      assert.equal(Math.abs(pairs[index].period - pairs[index + 1].period), 1);
    }
  }
  assert.ok(lessons.some((lesson, index) => lessons.slice(0, index).some(other => other.day === lesson.day && other.period === lesson.period && other.teacher === lesson.teacher)));
});


test('class grade parser supports numeric and Turkish written class names', () => {
  assert.equal(classGrade('3-A'), 3);
  assert.equal(classGrade('Üçüncü Sınıf A'), 3);
  assert.equal(classGrade('Dördüncü sınıf B'), 4);
  assert.equal(classGrade('A Şubesi'), null);
});
