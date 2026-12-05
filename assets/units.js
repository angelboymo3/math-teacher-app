(function (root) {
  'use strict';
  // Keep all unit deletion cleanup together.
  function removeUnit(course, id) {
    if (!course.units.some(unit => unit.id === id)) throw new Error('단원을 찾을 수 없습니다.');
    for (const link of course.materialLinks ?? []) if (link.unitId === id) link.unitId = null;
    course.units = course.units.filter(unit => unit.id !== id);
    for (const area of course.assessmentAreas) area.unitIds = area.unitIds.filter(unitId => unitId !== id);
    course.progress = course.progress.filter(item => item.unitId !== id);
    for (const exam of course.exams) exam.unitIds = exam.unitIds.filter(unitId => unitId !== id);
  }
  class Units {
    constructor(store, createId = () => root.crypto.randomUUID()) { this.store = store; this.createId = createId; }
    current(semesterId, courseId) {
      const data = this.store.data;
      const course = data?.semesters.find(s => s.id === semesterId)?.courses.find(c => c.id === courseId);
      if (!course || data.selectedSemesterId !== semesterId || data.selectedCourseId !== courseId) throw new Error('선택한 학기와 과목을 다시 확인해 주세요.');
      return course;
    }
    draft(semesterId, courseId) {
      this.current(semesterId, courseId);
      const data = structuredClone(this.store.data);
      return { data, course: data.semesters.find(s => s.id === semesterId).courses.find(c => c.id === courseId) };
    }
    name(course, input, id) {
      const name = typeof input === 'string' ? input.trim() : '';
      let message;
      if (!name) message = '단원 이름을 입력해 주세요.';
      else if ([...name].length > 30) message = '단원 이름은 30자 이내로 입력해 주세요.';
      else if (course.units.some(unit => unit.id !== id && unit.name.trim() === name)) message = '같은 이름의 단원이 있습니다. 다른 이름을 입력해 주세요.';
      if (message) { const error = new Error(message); error.field = 'name'; throw error; }
      return name;
    }
    add(semesterId, courseId, name) {
      const { data, course } = this.draft(semesterId, courseId);
      const validName = this.name(course, name);
      course.units.push({ id: this.createId(), name: validName });
      return this.store.save(data);
    }
    edit(semesterId, courseId, id, name) {
      const { data, course } = this.draft(semesterId, courseId), unit = course.units.find(item => item.id === id);
      if (!unit) throw new Error('단원을 찾을 수 없습니다.');
      unit.name = this.name(course, name, id);
      return this.store.save(data);
    }
    remove(semesterId, courseId, id) {
      const { data, course } = this.draft(semesterId, courseId);
      removeUnit(course, id);
      return this.store.save(data);
    }
  }
  const api = { Units, removeUnit };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PuliUnits = api;
})(globalThis);
