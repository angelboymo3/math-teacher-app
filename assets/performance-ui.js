(() => {
  'use strict';
  const store = window.PuliStorage.workspace, service = new window.PuliPerformance.Performance(store);
  const el = id => document.getElementById(id), panel = el('performance');
  let courseId, classId, cells = [], localChange = false;
  const selected = () => store.data?.semesters.find(s => s.id === store.data.selectedSemesterId)?.courses.find(c => c.id === store.data.selectedCourseId);
  const node = (tag, text) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; return n; };
  const entries = () => cells.map(c => ({ studentId: c.studentId, assessmentAreaId: c.assessmentAreaId, value: c.input.value }));
  function render(retained = []) {
    const course = selected();
    if (courseId !== course?.id) { classId = undefined; courseId = course?.id; }
    if (!course?.classes.some(c => c.id === classId)) classId = course?.classes[0]?.id;
    const select = el('performance-class'); select.replaceChildren();
    for (const cls of course?.classes ?? []) { const option = node('option', cls.name); option.value = cls.id; select.append(option); }
    select.value = classId ?? ''; select.disabled = !course;
    el('add-student').disabled = !course;
    const students = course?.students.filter(s => s.classId === classId) ?? [];
    const empty = el('performance-empty');
    empty.textContent = !course ? '과목을 먼저 선택해 주세요.' : !course.assessmentAreas.length ? '평가 계획 탭에서 영역을 먼저 추가해 주세요' : !students.length ? '학생 추가를 눌러 주세요' : '';
    empty.hidden = !empty.textContent;
    el('performance-scroll').hidden = !students.length;
    el('save-performance').disabled = !students.length || !course?.assessmentAreas.length;
    el('performance-status').textContent = '';
    el('performance-status').classList.remove('backup-error');
    const table = el('performance-table'); table.replaceChildren(); cells = [];
    if (!students.length) return;
    table.append(node('caption', '학생과 점수 격자'));
    const head = node('thead'), header = node('tr'), first = node('th', '학생'); first.scope = 'col'; header.append(first);
    for (const area of course.assessmentAreas) { const th = node('th', area.name); th.scope = 'col'; th.append(node('small', `만점 ${area.maxScore}점`)); header.append(th); }
    head.append(header); table.append(head);
    const body = node('tbody');
    for (const student of students) {
      const row = node('tr'), title = node('th', student.name); title.scope = 'row';
      const remove = node('button', '삭제'); remove.type = 'button'; remove.setAttribute('aria-label', `${student.name} 삭제`);
      remove.addEventListener('click', () => {
        const count = course.scores.filter(s => s.studentId === student.id).length;
        if (!window.confirm(`${student.name}과 저장된 점수 ${count}칸을 삭제할까요?`)) return;
        mutate(() => service.remove(store.data.selectedSemesterId, course.id, classId, student.id), '학생과 점수를 삭제했습니다.');
      });
      title.append(remove); row.append(title);
      for (const area of course.assessmentAreas) {
        const td = node('td'), input = node('input'), error = node('p');
        input.type = 'text'; input.inputMode = 'decimal'; input.autocomplete = 'off';
        input.setAttribute('aria-label', `${student.name}, ${area.name}, 만점 ${area.maxScore}점`);
        error.id = `performance-error-${cells.length}`; error.className = 'assessment-field-error';
        input.setAttribute('aria-describedby', error.id);
        const draft = retained.find(e => e.studentId === student.id && e.assessmentAreaId === area.id);
        input.value = draft?.value ?? course.scores.find(s => s.studentId === student.id && s.assessmentAreaId === area.id)?.score ?? '';
        cells.push({ studentId: student.id, assessmentAreaId: area.id, input, error }); td.append(input, error); row.append(td);
      }
      body.append(row);
    }
    table.append(body);
  }
  function mutate(action, message) {
    const draft = entries(); localChange = true;
    try { action(); render(draft); el('performance-status').textContent = message; el('add-student').focus(); }
    catch (error) { el('performance-status').textContent = error.message; el('performance-status').classList.add('backup-error'); }
    finally { localChange = false; }
  }
  el('add-student').addEventListener('click', () => mutate(() => service.add(store.data.selectedSemesterId, courseId, classId), '학생을 추가했습니다.'));
  el('performance-class').addEventListener('change', event => { classId = event.target.value; render(); });
  el('performance-form').addEventListener('submit', event => {
    event.preventDefault();
    for (const cell of cells) { cell.error.textContent = ''; cell.input.removeAttribute('aria-invalid'); }
    try {
      const result = service.save(store.data.selectedSemesterId, courseId, classId, entries(), count => window.confirm(`저장된 점수 ${count}칸을 비웁니다. 저장할까요?`));
      if (result) { el('performance-status').classList.remove('backup-error'); el('performance-status').textContent = '점수를 저장했습니다.'; el('save-performance').focus(); }
    } catch (error) {
      el('performance-status').textContent = error.message; el('performance-status').classList.add('backup-error');
      for (const invalid of error.cells ?? []) {
        const cell = cells.find(c => c.studentId === invalid.studentId && c.assessmentAreaId === invalid.assessmentAreaId);
        cell.error.textContent = invalid.message; cell.input.setAttribute('aria-invalid', 'true');
      }
      cells.find(c => c.input.hasAttribute('aria-invalid'))?.input.focus();
    }
  });
  store.subscribe(() => { if (!localChange) render(); });
  new MutationObserver(() => render()).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  render();
})();
