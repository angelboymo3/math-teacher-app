(function (root) {
  'use strict';
  const KEY = 'puli-process.workspace';
  const LIMIT = 2 * 1024 * 1024;
  class StorageError extends Error {
    constructor(code, message) { super(message); this.code = code; }
  }
  const empty = () => ({ format: 'puli-process-backup', version: 7, selectedSemesterId: null, selectedCourseId: null, semesters: [] });
  function example() {
    return { ...empty(), selectedSemesterId: 'example-semester', selectedCourseId: 'example-course', semesters: [
      { id: 'example-semester', name: '예시 학기', courses: [
        { id: 'example-course', name: '공통수학2 (예시)', grade: '1학년', classCount: 3,
          classes: Array.from({ length: 3 }, (_, i) => ({ id: 'example-class-' + i, name: `${i + 1}반` })),
          progress: [], exams: [], questionIdeas: [], materialLinks: [],
          // 첫 방문에만 만드는 가상 학생과 점수. 빈칸은 점수 항목을 만들지 않는다.
          students: [1, 2, 3].map(n => ({ id: 'example-student-' + n, classId: 'example-class-0', name: `학생${n}` })),
          scores: [
            { studentId: 'example-student-1', assessmentAreaId: 'example-area-written', score: 80 },
            { studentId: 'example-student-1', assessmentAreaId: 'example-area-report', score: 15.5 },
            { studentId: 'example-student-2', assessmentAreaId: 'example-area-report', score: 0 },
            { studentId: 'example-student-3', assessmentAreaId: 'example-area-presentation', score: 20 }
          ],
          units: ['도형의 방정식', '집합과 명제', '함수와 그래프'].map((name, i) => ({ id: 'example-unit-' + i, name })),
          assessmentAreas: [
            { id: 'example-area-written', name: '지필평가', weight: 60, maxScore: 100, achievementNotes: '', unitIds: [] },
            { id: 'example-area-report', name: '수행평가1(탐구 보고서)', weight: 20, maxScore: 20, achievementNotes: '', unitIds: [] },
            { id: 'example-area-presentation', name: '수행평가2(발표)', weight: 20, maxScore: 20, achievementNotes: '', unitIds: [] }
          ] }
      ] }
    ] };
  }
  function invalid(message = '백업의 필수 항목이나 구조가 올바르지 않습니다.') {
    throw new StorageError('shape', `${message} 기존 데이터는 변경하지 않았습니다.`);
  }
  function objectWith(value, keys) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) invalid();
  }
  function text(value) { if (typeof value !== 'string' || !value.trim()) invalid('이름과 번호에는 빈 문자열을 사용할 수 없습니다.'); }
  function list(value) { if (!Array.isArray(value)) invalid(); }
  function weightTenths(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100 || Math.round(value * 10) / 10 !== value) {
      throw new Error('반영 비율은 0~100 사이의 수로 소수 첫째 자리까지 입력해 주세요.');
    }
    return Math.round(value * 10);
  }
  function validateMaterialLink(item, unitIds) {
    function fail(message, field) { const error = new Error(message); error.field = field; throw error; }
    function trimmed(value, limit, required, label, field) {
      if (typeof value !== 'string') fail(`${label}는 글자로 입력해 주세요.`, field);
      const result = value.trim();
      if ((required && !result) || [...result].length > limit) fail(`${label}는 ${limit}자 이내로 입력해 주세요.`, field);
      return result;
    }
    const title = trimmed(item.title, 100, true, '자료 제목', 'title');
    const url = trimmed(item.url, 2048, true, '자료 주소', 'url');
    const memo = trimmed(item.memo, 500, false, '자료 메모', 'memo');
    if (!url.startsWith('https://') || /[\s\\\u0000-\u001f\u007f]/u.test(url)) fail('자료 주소는 올바른 https:// 주소여야 합니다.', 'url');
    try { const parsed = new URL(url); if (parsed.protocol !== 'https:' || !parsed.hostname) fail(); }
    catch { fail('자료 주소는 올바른 https:// 주소여야 합니다.', 'url'); }
    if (item.unitId !== null && !unitIds.has(item.unitId)) fail('자료는 같은 과목의 단원 번호에 연결하거나 미연결(null)로 지정해 주세요.', 'unitId');
    return { title, url, unitId: item.unitId, memo };
  }
  function validate(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.format !== 'puli-process-backup') {
      throw new StorageError('format', '수학 쌤그리드 (SsamGrid) 백업 파일이 아닙니다. 이 앱에서 내보낸 JSON 파일을 선택해 주세요.');
    }
    if (![1, 2, 3, 4, 5, 6, 7].includes(value.version)) throw new StorageError('version', '이 버전의 앱에서 지원하지 않는 백업입니다. 파일을 만든 앱 버전을 확인해 주세요.');
    objectWith(value, Object.keys(empty()));
    list(value.semesters);
    if (value.version === 1) {
      if (value.semesters.length || value.selectedSemesterId !== null || value.selectedCourseId !== null) invalid('버전 1 백업은 빈 보관함이어야 합니다.');
      return empty();
    }
    // Reserve all existing IDs so migration cannot collide with a later course.
    const reserved = new Set();
    function reserve(node) {
      if (!node || typeof node !== 'object') return;
      if (typeof node.id === 'string') reserved.add(node.id);
      Object.values(node).forEach(reserve);
    }
    reserve(value);
    let nextClass = 0;
    function migratedId() {
      let id;
      do { id = 'migrated-class-' + ++nextClass; } while (reserved.has(id));
      reserved.add(id); return id;
    }
    const ids = new Set();
    function uniqueId(id) { text(id); if (ids.has(id)) invalid('고유 번호가 중복되었습니다.'); ids.add(id); }
    function uniqueName(name, names) { text(name); if (names.has(name.trim())) invalid('같은 목록에 이름이 중복되었습니다.'); names.add(name.trim()); }
    const semesterNames = new Set();
    const semesters = value.semesters.map(semester => {
      objectWith(semester, ['id', 'name', 'courses']);
      uniqueId(semester.id); uniqueName(semester.name, semesterNames); list(semester.courses);
      const courseNames = new Set();
      const courses = semester.courses.map(course => {
        objectWith(course, ['id', 'name', 'grade', 'classCount', 'units', ...(value.version >= 3 ? ['assessmentAreas'] : []), ...(value.version >= 4 ? ['classes', 'progress', 'exams', 'questionIdeas'] : []), ...(value.version >= 6 ? ['students', 'scores'] : []), ...(value.version >= 7 ? ['materialLinks'] : [])]);
        uniqueId(course.id); uniqueName(course.name, courseNames); text(course.grade);
        if (!Number.isSafeInteger(course.classCount) || course.classCount < 1) invalid('학급 수는 1 이상의 정수여야 합니다.');
        list(course.units);
        const unitNames = new Set();
        const units = course.units.map(unit => {
          objectWith(unit, ['id', 'name']); uniqueId(unit.id); uniqueName(unit.name, unitNames);
          return { id: unit.id, name: unit.name };
        });
        const areaNames = new Set(), unitIds = new Set(units.map(unit => unit.id));
        const sourceAreas = value.version >= 3 ? course.assessmentAreas : [];
        list(sourceAreas);
        const assessmentAreas = sourceAreas.map(area => {
          objectWith(area, ['id', 'name', 'weight', 'maxScore', 'achievementNotes', 'unitIds']);
          uniqueId(area.id); uniqueName(area.name, areaNames);
          try { weightTenths(area.weight); } catch (error) { invalid(error.message); }
          if (!Number.isSafeInteger(area.maxScore) || area.maxScore < 1) invalid('만점은 1 이상의 정수여야 합니다.');
          if (typeof area.achievementNotes !== 'string') invalid('성취수준 메모는 글자로 입력해 주세요.');
          list(area.unitIds);
          if (new Set(area.unitIds).size !== area.unitIds.length || area.unitIds.some(id => !unitIds.has(id))) invalid('연결 단원은 같은 과목의 단원 번호를 중복 없이 지정해 주세요.');
          return { id: area.id, name: area.name, weight: area.weight, maxScore: area.maxScore, achievementNotes: area.achievementNotes, unitIds: [...area.unitIds] };
        });
        if (course.classCount > LIMIT) invalid('학급 목록이 백업 가능한 크기를 넘습니다.');
        const sourceClasses = value.version >= 4 ? course.classes : Array.from({ length: course.classCount }, (_, i) => ({ id: migratedId(), name: `${i + 1}반` }));
        list(sourceClasses);
        if (sourceClasses.length !== course.classCount) invalid('학급 수와 반 목록의 길이가 다릅니다.');
        const classes = sourceClasses.map(item => {
          objectWith(item, ['id', 'name']); uniqueId(item.id); text(item.name);
          return { id: item.id, name: item.name };
        });
        const classIds = new Set(classes.map(item => item.id)), pairs = new Set();
        const sourceProgress = value.version >= 4 ? course.progress : [];
        list(sourceProgress);
        const progress = sourceProgress.map(item => {
          objectWith(item, ['classId', 'unitId', 'status', 'note']);
          if (!classIds.has(item.classId) || !unitIds.has(item.unitId)) invalid('진도는 같은 과목의 반과 단원에 연결해야 합니다.');
          const pair = JSON.stringify([item.classId, item.unitId]);
          if (pairs.has(pair)) invalid('같은 반과 단원의 진도가 중복되었습니다.');
          pairs.add(pair);
          if (!['not_started', 'in_progress', 'completed'].includes(item.status)) invalid('진도 상태가 올바르지 않습니다.');
          if (typeof item.note !== 'string' || [...item.note].length > 200) invalid('진도 메모는 200자 이내로 입력해 주세요.');
          return { ...item };
        });
        const sourceExams = value.version >= 4 ? course.exams : [];
        list(sourceExams);
        const exams = sourceExams.map(item => {
          objectWith(item, ['id', 'name', 'date', 'unitIds', ...(value.version >= 5 ? ['rangeNote'] : [])]); uniqueId(item.id); text(item.name);
          if (typeof item.date !== 'string') invalid('시험 날짜는 글자여야 합니다.');
          list(item.unitIds);
          if (new Set(item.unitIds).size !== item.unitIds.length || item.unitIds.some(id => !unitIds.has(id))) invalid('시험 단원은 같은 과목의 단원 번호를 중복 없이 지정해 주세요.');
          const rangeNote = value.version >= 5 ? item.rangeNote : '';
          if (typeof rangeNote !== 'string' || [...rangeNote].length > 100) invalid('범위 메모는 100자 이내의 글자로 입력해 주세요.');
          return { ...item, unitIds: [...item.unitIds], rangeNote };
        });
        const sourceIdeas = value.version >= 4 ? course.questionIdeas : [];
        list(sourceIdeas);
        const questionIdeas = sourceIdeas.map(item => {
          objectWith(item, ['id', 'text']); uniqueId(item.id); text(item.text);
          return { ...item };
        });
        const sourceStudents = value.version >= 6 ? course.students : [];
        list(sourceStudents);
        const studentNames = new Set();
        const students = sourceStudents.map(item => {
          objectWith(item, ['id', 'classId', 'name']); uniqueId(item.id);
          if (!classIds.has(item.classId)) invalid('학생은 같은 과목의 반에 연결해야 합니다.');
          if (typeof item.name !== 'string' || item.name !== item.name.trim() || !/^학생[1-9][0-9]*$/.test(item.name)) invalid('학생 이름은 학생 뒤에 양의 정수를 붙여 입력해 주세요. 예: 학생1');
          const pair = JSON.stringify([item.classId, item.name]);
          if (studentNames.has(pair)) invalid('같은 반의 학생 이름이 중복되었습니다.');
          studentNames.add(pair);
          return { ...item };
        });
        const sourceScores = value.version >= 6 ? course.scores : [];
        list(sourceScores);
        const studentIds = new Set(students.map(item => item.id));
        const areas = new Map(assessmentAreas.map(item => [item.id, item])), scorePairs = new Set();
        const scores = sourceScores.map(item => {
          objectWith(item, ['studentId', 'assessmentAreaId', 'score']);
          const area = areas.get(item.assessmentAreaId);
          if (!studentIds.has(item.studentId) || !area) invalid('점수는 같은 과목의 학생과 평가영역에 연결해야 합니다.');
          const pair = JSON.stringify([item.studentId, item.assessmentAreaId]);
          if (scorePairs.has(pair)) invalid('같은 학생과 평가영역의 점수가 중복되었습니다.');
          scorePairs.add(pair);
          if (typeof item.score !== 'number' || !Number.isFinite(item.score) || item.score < 0 || item.score > area.maxScore) invalid('점수는 0 이상 해당 평가영역 만점 이하의 유한한 숫자여야 합니다.');
          return { ...item };
        });
        const sourceLinks = value.version >= 7 ? course.materialLinks : [];
        list(sourceLinks);
        const materialLinks = sourceLinks.map(item => {
          objectWith(item, ['id', 'title', 'url', 'unitId', 'memo']);
          uniqueId(item.id);
          try { return { id: item.id, ...validateMaterialLink(item, unitIds) }; }
          catch (error) { invalid(error.message); }
        });
        return { id: course.id, name: course.name, grade: course.grade, classCount: classes.length, units, assessmentAreas, classes, progress, exams, questionIdeas, students, scores, materialLinks };
      });
      return { id: semester.id, name: semester.name, courses };
    });
    const selected = semesters.find(s => s.id === value.selectedSemesterId);
    if (value.selectedSemesterId !== null && !selected) invalid('선택한 학기가 목록에 없습니다.');
    if (value.selectedCourseId !== null && !selected?.courses.some(c => c.id === value.selectedCourseId)) {
      invalid('선택한 과목이 선택한 학기에 속하지 않습니다.');
    }
    return { ...empty(), selectedSemesterId: value.selectedSemesterId, selectedCourseId: value.selectedCourseId, semesters };
  }
  function freeze(value) {
    Object.values(value).forEach(child => { if (child && typeof child === 'object') freeze(child); });
    return Object.freeze(value);
  }
  function counts(value) {
    const data = validate(value);
    return { semesters: data.semesters.length, courses: data.semesters.reduce((sum, semester) => sum + semester.courses.length, 0) };
  }
  function parse(text) {
    if (new Blob([text]).size > LIMIT) throw new StorageError('size', '백업 파일은 2MB 이하로 선택해 주세요.');
    let value;
    try { value = JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch { throw new StorageError('json', 'JSON 파일을 읽을 수 없습니다. 파일 내용이 손상되었거나 JSON 형식이 아닙니다.'); }
    return validate(value);
  }
  function storageFailure(error) {
    return new StorageError('storage', error?.name === 'QuotaExceededError'
      ? '브라우저 저장 공간이 부족합니다. 기존 데이터는 유지했습니다. 공간을 확보한 뒤 다시 시도해 주세요.'
      : '브라우저 저장소에 접근할 수 없습니다. 사이트의 저장 허용 설정을 확인한 뒤 다시 시도해 주세요.');
  }
  class Store {
    constructor(getStorage = () => root.localStorage) { this.getStorage = getStorage; this.raw = null; this.data = null; this.hasRead = false; this.listeners = new Set(); }
    subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
    notify() {
      for (const listener of this.listeners) {
        try { listener(this.data); } catch (error) { console.error('화면 갱신 실패', error); }
      }
    }
    readRaw() {
      try { return this.getStorage().getItem(KEY); }
      catch (error) { throw storageFailure(error); }
    }
    load() {
      try {
      this.hasRead = false;
      this.data = null;
      const raw = this.readRaw();
      this.raw = raw;
      this.hasRead = true;
      this.data = null;
      if (raw === null) return this.save(example());
      const parsed = parse(raw); // Migrate in memory only; opening an old store never rewrites it.
      this.data = freeze(parsed);
      return this.data;
      } finally { this.notify(); }
    }
    save(value) {
      const next = validate(value);
      if (!this.hasRead) throw new StorageError('unread', '저장 상태를 먼저 다시 확인해 주세요.');
      if (this.readRaw() !== this.raw) throw new StorageError('conflict', '저장 원본이 읽었을 때와 달라 덮어쓰지 않았습니다. 저장 상태를 다시 확인한 뒤 시도해 주세요.');
      const serialized = JSON.stringify(next);
      if (new Blob([serialized]).size > LIMIT) throw new StorageError('size', '저장 내용은 백업 가능한 크기인 2MB 이하여야 합니다. 기존 데이터는 유지했습니다.');
      try { this.getStorage().setItem(KEY, serialized); }
      catch (error) { throw storageFailure(error); }
      this.raw = serialized;
      this.data = freeze(next);
      this.notify();
      return this.data;
    }
  }
  // All UI modules use this single store; Store remains injectable for isolated tests.
  const workspace = new Store();
  const api = { KEY, LIMIT, empty, example, validate, parse, counts, weightTenths, validateMaterialLink, Store, workspace };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PuliStorage = api;
})(globalThis);
