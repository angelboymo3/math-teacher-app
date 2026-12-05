(function (root) {
  'use strict';
  const storage = typeof module !== 'undefined' && module.exports ? require('./storage.js') : root.PuliStorage;
  class MaterialLinks {
    constructor(store, createId = () => root.crypto.randomUUID()) { this.store = store; this.createId = createId; }
    draft(semesterId, courseId) {
      const data = structuredClone(this.store.data);
      const course = data?.semesters.find(s => s.id === semesterId)?.courses.find(c => c.id === courseId);
      if (!course || data.selectedSemesterId !== semesterId || data.selectedCourseId !== courseId) throw new Error('선택한 학기와 과목을 다시 확인해 주세요.');
      return { data, course };
    }
    save(semesterId, courseId, id, input) {
      const { data, course } = this.draft(semesterId, courseId);
      const values = storage.validateMaterialLink(input, new Set(course.units.map(unit => unit.id)));
      if (id !== null) {
        const link = course.materialLinks.find(item => item.id === id);
        if (!link) throw new Error('링크를 찾을 수 없습니다.');
        Object.assign(link, values);
      } else course.materialLinks.push({ id: this.createId(), ...values });
      return this.store.save(data);
    }
    remove(semesterId, courseId, id) {
      const { data, course } = this.draft(semesterId, courseId);
      if (!course.materialLinks.some(item => item.id === id)) throw new Error('링크를 찾을 수 없습니다.');
      course.materialLinks = course.materialLinks.filter(item => item.id !== id);
      return this.store.save(data);
    }
  }
  const api = { MaterialLinks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PuliMaterialLinks = api;
})(globalThis);
