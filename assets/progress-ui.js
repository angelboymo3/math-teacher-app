(() => {
  'use strict';
  const store = window.PuliStorage.workspace, { Progress, cell, labels } = window.PuliProgress;
  const progress = new Progress(store), el = id => document.getElementById(id), dialog = el('progress-dialog');
  let context;
  const selected = () => store.data?.semesters.find(s => s.id === store.data.selectedSemesterId)?.courses.find(c => c.id === store.data.selectedCourseId);
  function node(tag, text) { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; return n; }
  function render() {
    const course = selected(), table = el('progress-table');
    table.replaceChildren();
    el('progress-empty').hidden = !!course?.units.length;
    el('progress-empty').textContent = course ? '단원을 추가해 주세요' : '과목을 먼저 선택해 주세요.';
    el('progress-scroll').hidden = !course?.units.length;
    if (!course?.units.length) return;
    table.append(node('caption', '반별 진도 격자'));
    const head = node('thead'), header = node('tr');
    for (const name of ['반 / 단원', ...course.units.map(u => u.name)]) { const th = node('th', name); th.scope = 'col'; header.append(th); }
    head.append(header); table.append(head);
    const body = node('tbody');
    for (const cls of course.classes) {
      const row = node('tr'), title = node('th', cls.name); title.scope = 'row'; row.append(title);
      for (const unit of course.units) {
        const value = cell(course, cls.id, unit.id), td = node('td'), button = node('button');
        button.type = 'button'; button.className = 'progress-cell'; button.dataset.status = value.status;
        button.dataset.classId = cls.id; button.dataset.unitId = unit.id;
        button.setAttribute('aria-label', `${cls.name}, ${unit.name}, ${labels[value.status]}${value.note ? ', 메모: ' + value.note : ''}, 진도 편집`);
        button.append(node('span', labels[value.status]));
        if (value.note) { const note = node('span', value.note); note.className = 'progress-note'; button.append(note); }
        button.addEventListener('click', () => {
          context = { semesterId: store.data.selectedSemesterId, courseId: course.id, classId: cls.id, unitId: unit.id };
          el('progress-context').textContent = `${course.name} · ${cls.name} · ${unit.name}`;
          el('progress-state').value = value.status; el('progress-note').value = value.note;
          el('progress-error').textContent = ''; el('progress-status').textContent = '';
          dialog.showModal(); el('progress-state').focus();
        });
        td.append(button); row.append(td);
      }
      body.append(row);
    }
    table.append(body);
  }
  el('progress-form').addEventListener('submit', event => {
    event.preventDefault(); el('progress-error').textContent = '';
    try {
      progress.save(context.semesterId, context.courseId, context.classId, context.unitId, el('progress-state').value, el('progress-note').value);
      dialog.close(); el('progress-status').textContent = '진도가 저장되었습니다.';
    } catch (error) { el('progress-error').textContent = error.message; }
  });
  el('cancel-progress').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const button = [...el('progress-table').querySelectorAll('button')].find(b => b.dataset.classId === context?.classId && b.dataset.unitId === context?.unitId);
    (button ?? el('exams')).focus();
  });
  store.subscribe(() => { render(); el('progress-status').textContent = ''; }); render();
})();
