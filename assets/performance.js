(function (root) {
  'use strict';
  function inspect(course, classId, entries) {
    const students = course.students.filter(s => s.classId === classId), errors = [], scores = [];
    for (const student of students) for (const area of course.assessmentAreas) {
      const entry = entries.find(e => e.studentId === student.id && e.assessmentAreaId === area.id);
      const text = typeof entry?.value === 'string' ? entry.value.trim() : '';
      if (!text) continue;
      const score = Number(text);
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text) || !Number.isFinite(score) || score < 0 || score > area.maxScore) {
        errors.push({ studentId: student.id, assessmentAreaId: area.id, message: `0 이상 ${area.maxScore} 이하의 숫자를 입력해 주세요.` });
      } else scores.push({ studentId: student.id, assessmentAreaId: area.id, score });
    }
    const ids = new Set(students.map(s => s.id));
    const cleared = course.scores.filter(s => ids.has(s.studentId) && !scores.some(n => n.studentId === s.studentId && n.assessmentAreaId === s.assessmentAreaId)).length;
    return { errors, scores, cleared, ids };
  }
  class Performance {
    constructor(store, createId = () => root.crypto.randomUUID()) { this.store = store; this.createId = createId; }
    draft(semesterId, courseId, classId) {
      const data = structuredClone(this.store.data);
      const course = data?.semesters.find(s => s.id === semesterId)?.courses.find(c => c.id === courseId);
      if (!course || data.selectedSemesterId !== semesterId || data.selectedCourseId !== courseId || !course.classes.some(c => c.id === classId)) throw new Error('선택한 과목과 반을 다시 확인해 주세요.');
      return { data, course };
    }
    add(semesterId, courseId, classId) {
      const { data, course } = this.draft(semesterId, courseId, classId);
      let number = 0n;
      for (const s of course.students.filter(s => s.classId === classId)) { const n = BigInt(s.name.slice(2)); if (n > number) number = n; }
      course.students.push({ id: this.createId(), classId, name: `학생${number + 1n}` });
      return this.store.save(data);
    }
    remove(semesterId, courseId, classId, studentId) {
      const { data, course } = this.draft(semesterId, courseId, classId);
      if (!course.students.some(s => s.id === studentId && s.classId === classId)) throw new Error('학생을 찾을 수 없습니다.');
      course.students = course.students.filter(s => s.id !== studentId);
      course.scores = course.scores.filter(s => s.studentId !== studentId);
      return this.store.save(data);
    }
    save(semesterId, courseId, classId, entries, confirmClear = () => false) {
      const { data, course } = this.draft(semesterId, courseId, classId);
      const result = inspect(course, classId, entries);
      if (result.errors.length) { const error = new Error('점수 칸을 확인해 주세요. 아직 저장하지 않았습니다.'); error.cells = result.errors; throw error; }
      if (result.cleared && !confirmClear(result.cleared)) return null;
      course.scores = [...course.scores.filter(s => !result.ids.has(s.studentId)), ...result.scores];
      return this.store.save(data);
    }
  }
  const api = { Performance, inspect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PuliPerformance = api;
})(globalThis);
