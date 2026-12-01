(function (root) {
  'use strict';
  class Semesters {
    constructor(store, createId = () => root.crypto.randomUUID()) { this.store = store; this.createId = createId; }
    draft() {
      if (!this.store.data) throw new Error('저장 상태를 먼저 확인해 주세요.');
      return structuredClone(this.store.data);
    }
    find(data, id) {
      const semester = data.semesters.find(item => item.id === id);
      if (!semester) throw new Error('학기를 찾을 수 없습니다. 목록을 다시 확인해 주세요.');
      return semester;
    }
    name(data, input, exceptId = null) {
      const name = typeof input === 'string' ? input.trim() : '';
      if (!name) throw new Error('학기 이름을 입력해 주세요.');
      if (data.semesters.some(s => s.id !== exceptId && s.name.trim() === name)) throw new Error('같은 이름의 학기가 있습니다. 다른 이름을 입력해 주세요.');
      return name;
    }
    add(input) {
      const data = this.draft(), name = this.name(data, input), id = this.createId();
      data.semesters.push({ id, name, courses: [] });
      data.selectedSemesterId = id; data.selectedCourseId = null;
      return this.store.save(data);
    }
    rename(id, input) {
      const data = this.draft(), semester = this.find(data, id);
      semester.name = this.name(data, input, id);
      return this.store.save(data);
    }
    select(id) {
      const data = this.draft(), semester = this.find(data, id);
      if (id === data.selectedSemesterId) return this.store.data;
      data.selectedSemesterId = id; data.selectedCourseId = semester.courses[0]?.id ?? null;
      return this.store.save(data);
    }
    remove(id) {
      const data = this.draft(); this.find(data, id);
      data.semesters = data.semesters.filter(s => s.id !== id);
      data.selectedSemesterId = data.semesters[0]?.id ?? null;
      data.selectedCourseId = data.semesters[0]?.courses[0]?.id ?? null;
      return this.store.save(data);
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { Semesters };
  else root.PuliSemesters = { Semesters };
})(globalThis);
