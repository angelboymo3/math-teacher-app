(function (root) {
  'use strict';
  function validDate(date) {
    if (date === '') return true;
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const [year, month, day] = date.split('-').map(Number);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  }
  const sorted = course => [...course.exams].sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'));
  class Exams {
    constructor(store, createId = () => root.crypto.randomUUID()) { this.store = store; this.createId = createId; }
    draft(semesterId, courseId) {
      const data = structuredClone(this.store.data);
      const course = data?.semesters.find(s => s.id === semesterId)?.courses.find(c => c.id === courseId);
      if (!course || data.selectedSemesterId !== semesterId || data.selectedCourseId !== courseId) throw new Error('선택한 학기와 과목을 다시 확인해 주세요.');
      return { data, course };
    }
    fields(course, input) {
      const name = typeof input.name === 'string' ? input.name.trim() : '';
      const fail = (field, message) => { const error = new Error(message); error.field = field; throw error; };
      if (!name) fail('name', '시험 이름을 입력해 주세요.');
      if ([...name].length > 30) fail('name', '시험 이름은 30자 이내로 입력해 주세요.');
      if (!validDate(input.date)) fail('date', '존재하는 날짜를 YYYY-MM-DD 형식으로 입력하거나 비워 주세요.');
      if (!Array.isArray(input.unitIds) || input.unitIds.some(id => !course.units.some(u => u.id === id))) fail('units', '현재 과목의 단원을 선택해 주세요.');
      const rangeNote = input.rangeNote === undefined ? '' : input.rangeNote;
      if (typeof rangeNote !== 'string' || [...rangeNote].length > 100) fail('rangeNote', '범위 메모는 100자 이내로 입력해 주세요.');
      return { name, rangeNote, date: input.date, unitIds: course.units.filter(u => input.unitIds.includes(u.id)).map(u => u.id) };
    }
    add(semesterId, courseId, input) {
      const { data, course } = this.draft(semesterId, courseId);
      course.exams.push({ id: this.createId(), ...this.fields(course, input) });
      return this.store.save(data);
    }
    edit(semesterId, courseId, id, input) {
      const { data, course } = this.draft(semesterId, courseId), exam = course.exams.find(e => e.id === id);
      if (!exam) throw new Error('시험을 찾을 수 없습니다.');
      Object.assign(exam, this.fields(course, input));
      return this.store.save(data);
    }
    remove(semesterId, courseId, id) {
      const { data, course } = this.draft(semesterId, courseId);
      if (!course.exams.some(e => e.id === id)) throw new Error('시험을 찾을 수 없습니다.');
      course.exams = course.exams.filter(e => e.id !== id);
      return this.store.save(data);
    }
  }
  const api = { Exams, validDate, sorted };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PuliExams = api;
})(globalThis);
