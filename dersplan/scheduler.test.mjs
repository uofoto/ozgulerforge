import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultSchedule, defaultClasses, defaultTeachers, findConflict, PERIODS, validateLesson } from './scheduler.mjs';

test('default weekly schedule meets subject totals and school-day restrictions', () => {
  const lessons = createDefaultSchedule();
  assert.equal(defaultClasses().length, 24);
  assert.equal(PERIODS, 10);
  assert.deepEqual(defaultClasses().slice(0, 6), ['1-A','1-B','1-C','1-D','1-E','1-F']);
  assert.deepEqual(defaultClasses().slice(-6), ['4-A','4-B','4-C','4-D','4-E','4-F']);
  assert.equal(lessons.length, 84);
  assert.equal(lessons.filter(x => x.subject === 'Spor').length, 24);
  assert.equal(lessons.filter(x => x.subject === 'İngilizce').length, 48);
  assert.equal(lessons.filter(x => x.subject === 'Din Kültürü').length, 12);
  for (const className of defaultClasses()) {
    assert.equal(lessons.filter(x => x.className === className && x.subject === 'İngilizce').length, 2);
    assert.equal(lessons.filter(x => x.className === className && x.subject === 'Spor').length, 1);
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

test('validator reports class and teacher collisions and restricts religion days', () => {
  const lessons = [{ id: 'a', className: '1-A', subject: 'Spor', teacher: 'Bora', day: 'Pazartesi', period: 1 }];
  assert.match(validateLesson(lessons, { className: '1-A', subject: 'İngilizce', teacher: 'Ada', day: 'Pazartesi', period: 1 }), /zaten başka bir derste/);
  assert.match(validateLesson(lessons, { className: '1-B', subject: 'Spor', teacher: 'Bora', day: 'Pazartesi', period: 1 }), /bu saatte/);
  assert.match(validateLesson([], { className: '1-B', subject: 'Din Kültürü', teacher: 'Din', day: 'Cuma', period: 2 }), /Salı veya Çarşamba/);
  assert.equal(validateLesson(lessons, { id: 'a', className: '1-A', subject: 'Spor', teacher: 'Bora', day: 'Pazartesi', period: 1 }, 'a'), null);
});

test('custom class lists generate schedules using provided teacher names', () => {
  const classes = ['A','B'];
  const teachers = { Spor: 'Öğretmen S', İngilizce: 'Öğretmen İ', 'Din Kültürü': 'Öğretmen D' };
  const lessons = createDefaultSchedule(classes, teachers);
  assert.equal(lessons.length, 40);
  assert.ok(lessons.every(x => classes.includes(x.className) && teachers[x.subject] === x.teacher));
  assert.equal(lessons.filter(x => x.subject === 'Spor').length, 24);
  assert.equal(lessons.filter(x => x.subject === 'İngilizce').length, 4);
  assert.equal(lessons.filter(x => x.subject === 'Din Kültürü').length, 12);
  assert.equal(findConflict(lessons, { ...lessons[0] }, lessons[0].id), null);
});

test('user-configured weekly targets are scheduled without teacher or class collisions', () => {
  const targets = { sportWeekly: 25, sportDaily: 5, englishPerClass: 1, religionWeekly: 10 };
  const lessons = createDefaultSchedule(defaultClasses(), defaultTeachers(), targets);
  assert.equal(lessons.filter(x => x.subject === 'Spor').length, 25);
  assert.equal(lessons.filter(x => x.subject === 'İngilizce').length, 24);
  assert.equal(lessons.filter(x => x.subject === 'Din Kültürü').length, 10);
  assert.ok(lessons.filter(x => x.subject === 'Din Kültürü').every(x => ['Salı','Çarşamba'].includes(x.day)));
  for (let i = 0; i < lessons.length; i++) for (let j = i + 1; j < lessons.length; j++) {
    const a = lessons[i], b = lessons[j];
    if (a.day !== b.day || a.period !== b.period) continue;
    assert.notEqual(a.className, b.className);
    assert.notEqual(a.teacher, b.teacher);
  }
});
