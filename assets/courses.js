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
      if (classCount > 2 * 1024 * 1024) throw new Error('학급 목록이 백업 가능한 크기인 2MB를 넘습니다.');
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
      semester.courses.push({ id, ...fields, units: [], assessmentAreas: [], classes: Array.from({ length: fields.classCount }, (_, i) => ({ id: this.createId(), name: `${i + 1}반` })), progress: [], exams: [], questionIdeas: [], students: [], scores: [], materialLinks: [] }); data.selectedCourseId = id;
      return this.store.save(data);
    }
    edit(semesterId, id, input, confirmReduction = () => false) {
      const { data, semester } = this.draft(semesterId);
      const course = this.find(semester, id), fields = this.fields(semester, input, id);
      if (fields.classCount < course.classes.length) {
        const removed = course.classes.slice(fields.classCount), ids = new Set(removed.map(item => item.id));
        const progressCount = course.progress.filter(item => ids.has(item.classId)).length;
        const studentIds = new Set(course.students.filter(item => ids.has(item.classId)).map(item => item.id));
        const scoreCount = course.scores.filter(item => studentIds.has(item.studentId)).length;
        if (!confirmReduction({ classes: removed, progressCount, studentCount: studentIds.size, scoreCount })) return null;
        course.classes = course.classes.slice(0, fields.classCount);
        course.progress = course.progress.filter(item => !ids.has(item.classId));
        course.students = course.students.filter(item => !studentIds.has(item.id));
        course.scores = course.scores.filter(item => !studentIds.has(item.studentId));
      }
      while (course.classes.length < fields.classCount) course.classes.push({ id: this.createId(), name: `${course.classes.length + 1}반` });
      Object.assign(course, fields);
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
