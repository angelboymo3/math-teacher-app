(function (root) {
  'use strict';
  class Courses {
    constructor(store, createId = () => root.crypto.randomUUID()) { this.store = store; this.createId = createId; }
    draft(semesterId) {
      if (!this.store.data) throw new Error('저장 상태를 먼저 확인해 주세요.');
      const data = structuredClone(this.store.data);
      const semester = data.semesters.find(s => s.id === semesterId);
      if (!semester || data.selectedSemesterId !== semesterId) throw new Error('선택한 학기를 다시 확인해 주세요.');
      return { data, semester };
    }
    fields(semester, input, exceptId) {
      const name = input.name.trim(), grade = input.grade.trim();
      if (!name) throw new Error('과목명을 입력해 주세요.');
      if (!grade) throw new Error('학년을 입력해 주세요.');
      if (semester.courses.some(c => c.id !== exceptId && c.name.trim() === name)) throw new Error('같은 이름의 과목이 있습니다. 다른 이름을 입력해 주세요.');
      const classCount = Number(input.classCount);
      if (!Number.isSafeInteger(classCount) || classCount < 1) throw new Error('학급 수는 1 이상의 정수로 입력해 주세요.');
      return { name, grade, classCount };
    }
    find(semester, id) {
      const course = semester.courses.find(c => c.id === id);
      if (!course) throw new Error('과목을 찾을 수 없습니다. 목록을 다시 확인해 주세요.');
      return course;
    }
    add(semesterId, input) {
      const { data, semester } = this.draft(semesterId);
      const fields = this.fields(semester, input), id = this.createId();
      semester.courses.push({ id, ...fields, units: [], assessmentAreas: [] }); data.selectedCourseId = id;
      return this.store.save(data);
    }
    edit(semesterId, id, input) {
      const { data, semester } = this.draft(semesterId);
      Object.assign(this.find(semester, id), this.fields(semester, input, id));
      return this.store.save(data);
    }
    select(semesterId, id) {
      const { data, semester } = this.draft(semesterId); this.find(semester, id);
      data.selectedCourseId = id;
      return this.store.save(data);
    }
    remove(semesterId, id) {
      const { data, semester } = this.draft(semesterId); this.find(semester, id);
      semester.courses = semester.courses.filter(c => c.id !== id);
      data.selectedCourseId = semester.courses[0]?.id ?? null;
      return this.store.save(data);
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { Courses };
  else root.PuliCourses = { Courses };
})(globalThis);
