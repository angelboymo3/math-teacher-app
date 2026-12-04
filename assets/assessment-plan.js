(function (root) {
  'use strict';
  const storage = typeof module !== 'undefined' && module.exports ? require('./storage.js') : root.PuliStorage;
  function fieldError(field, message) { const error = new Error(message); error.field = field; throw error; }
  // The UI will call these mutations only after Save or confirmed deletion.
  class AssessmentPlan {
    constructor(store, createId = () => root.crypto.randomUUID()) { this.store = store; this.createId = createId; }
    current(semesterId, courseId) {
      const data = this.store.data;
      if (!data) throw new Error('저장 상태를 먼저 확인해 주세요.');
      const course = data.semesters.find(s => s.id === semesterId)?.courses.find(c => c.id === courseId);
      if (!course || data.selectedSemesterId !== semesterId || data.selectedCourseId !== courseId) throw new Error('선택한 학기와 과목을 다시 확인해 주세요.');
      return course;
    }
    draft(semesterId, courseId) {
      this.current(semesterId, courseId);
      const data = structuredClone(this.store.data);
      return { data, course: data.semesters.find(s => s.id === semesterId).courses.find(c => c.id === courseId) };
    }
    fields(course, input, existing) {
      const name = typeof input.name === 'string' ? input.name.trim() : '';
      if (!name) fieldError('name', '평가영역 이름을 입력해 주세요.');
      if (course.assessmentAreas.some(area => area.id !== existing?.id && area.name.trim() === name)) fieldError('name', '같은 이름의 평가영역이 있습니다. 다른 이름을 입력해 주세요.');
      const numeric = value => typeof value === 'number' ? value : typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value.trim()) ? Number(value) : NaN;
      const weight = numeric(input.weight), maxScore = numeric(input.maxScore);
      try { storage.weightTenths(weight); } catch (error) { fieldError('weight', error.message); }
      if (!Number.isSafeInteger(maxScore) || maxScore < 1) fieldError('maxScore', '만점은 1 이상의 정수로 입력해 주세요.');
      if (existing && course.scores.some(item => item.assessmentAreaId === existing.id && item.score > maxScore)) fieldError('maxScore', '이미 입력된 점수보다 만점을 낮출 수 없습니다. 해당 영역의 점수를 먼저 확인해 주세요.');
      const achievementNotes = input.achievementNotes ?? existing?.achievementNotes ?? '';
      if (typeof achievementNotes !== 'string') fieldError('achievementNotes', '성취수준 메모는 글자로 입력해 주세요.');
      const unitIds = input.unitIds ?? existing?.unitIds ?? [];
      if (!Array.isArray(unitIds) || new Set(unitIds).size !== unitIds.length || unitIds.some(id => !course.units.some(unit => unit.id === id))) throw new Error('연결 단원은 같은 과목의 단원 번호를 중복 없이 지정해 주세요.');
      return { name, weight, maxScore, achievementNotes: achievementNotes.trim(), unitIds: [...unitIds] };
    }
    find(course, id) {
      const area = course.assessmentAreas.find(item => item.id === id);
      if (!area) throw new Error('평가영역을 찾을 수 없습니다.');
      return area;
    }
    save(semesterId, courseId, data) {
      this.current(semesterId, courseId); // Recheck the selected context immediately before saving.
      return this.store.save(data);
    }
    add(semesterId, courseId, input) {
      const { data, course } = this.draft(semesterId, courseId);
      const fields = this.fields(course, input);
      course.assessmentAreas.push({ id: this.createId(), ...fields });
      return this.save(semesterId, courseId, data);
    }
    edit(semesterId, courseId, id, input) {
      const { data, course } = this.draft(semesterId, courseId), area = this.find(course, id);
      Object.assign(area, this.fields(course, input, area));
      return this.save(semesterId, courseId, data);
    }
    remove(semesterId, courseId, id) {
      const { data, course } = this.draft(semesterId, courseId);
      this.find(course, id);
      course.assessmentAreas = course.assessmentAreas.filter(area => area.id !== id);
      course.scores = course.scores.filter(item => item.assessmentAreaId !== id);
      return this.save(semesterId, courseId, data);
    }
    total(semesterId, courseId) {
      return this.current(semesterId, courseId).assessmentAreas.reduce((sum, area) => sum + storage.weightTenths(area.weight), 0) / 10;
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { AssessmentPlan };
  else root.PuliAssessmentPlan = { AssessmentPlan };
})(globalThis);
