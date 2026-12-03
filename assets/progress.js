(function (root) {
  'use strict';
  const labels = { not_started: '미시작', in_progress: '진행 중', completed: '완료' };
  function cell(course, classId, unitId) {
    return course.progress.find(item => item.classId === classId && item.unitId === unitId)
      ?? { classId, unitId, status: 'not_started', note: '' };
  }
  class Progress {
    constructor(store) { this.store = store; }
    save(semesterId, courseId, classId, unitId, status, note) {
      const data = structuredClone(this.store.data);
      const course = data?.semesters.find(s => s.id === semesterId)?.courses.find(c => c.id === courseId);
      if (!course || data.selectedSemesterId !== semesterId || data.selectedCourseId !== courseId) throw new Error('선택한 학기와 과목을 다시 확인해 주세요.');
      if (!course.classes.some(c => c.id === classId) || !course.units.some(u => u.id === unitId)) throw new Error('반과 단원을 다시 확인해 주세요.');
      if (!Object.hasOwn(labels, status)) throw new Error('진도 상태를 선택해 주세요.');
      if (typeof note !== 'string' || [...note].length > 200) throw new Error('진도 메모는 200자 이내로 입력해 주세요.');
      const item = { classId, unitId, status, note };
      const index = course.progress.findIndex(p => p.classId === classId && p.unitId === unitId);
      if (index < 0) course.progress.push(item);
      else course.progress[index] = item;
      return this.store.save(data);
    }
  }
  const api = { Progress, cell, labels };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PuliProgress = api;
})(globalThis);
