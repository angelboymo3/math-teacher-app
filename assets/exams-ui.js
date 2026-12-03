(() => {
  'use strict';
  const store = window.PuliStorage.workspace, exams = new window.PuliExams.Exams(store);
  const el = id => document.getElementById(id), dialog = el('exam-dialog');
  let semesterId, courseId, editingId, returnAction;
  const selected = () => store.data?.semesters.find(s => s.id === store.data.selectedSemesterId)?.courses.find(c => c.id === store.data.selectedCourseId);
  function node(tag, text) { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; return n; }
  function render() {
    const course = selected(), list = el('exam-list');
    for (const id of ['add-exam', 'exam-name', 'exam-date', 'exam-rangeNote', 'save-exam']) el(id).disabled = !course;
    el('exam-empty').hidden = !!course?.exams.length;
    el('exam-empty').textContent = course ? '시험 일정을 추가해 주세요' : '과목을 먼저 선택해 주세요.';
    list.replaceChildren();
    for (const exam of course ? window.PuliExams.sorted(course) : []) {
      const row = node('li'); row.className = 'exam-row'; row.dataset.examId = exam.id;
      const details = node('div'), name = node('h4', exam.name);
      const date = node('p', exam.date || '날짜 미정');
      const range = node('p', course.units.filter(u => exam.unitIds.includes(u.id)).map(u => u.name).join(' · ') || (exam.rangeNote ? '' : '범위 미정'));
      details.append(name, date);
      if (range.textContent) details.append(range);
      if (exam.rangeNote) { const note = node('p', exam.rangeNote); note.className = 'exam-range-note'; details.append(note); }
      const actions = node('div'); actions.className = 'assessment-actions';
      for (const [action, label] of [['edit', '수정'], ['delete', '삭제']]) {
        const button = node('button', label); button.type = 'button'; button.dataset.action = action;
        button.setAttribute('aria-label', exam.name + ' ' + label);
        button.addEventListener('click', () => open(exam, action)); actions.append(button);
      }
      row.append(details, actions); list.append(row);
    }
  }
  function clearError() {
    el('exam-error').textContent = '';
    el('exam-rangeNote-error').textContent = '';
    for (const id of ['exam-name', 'exam-date', 'exam-rangeNote']) el(id).removeAttribute('aria-invalid');
  }
  function report(error) {
    el(error.field === 'rangeNote' ? 'exam-rangeNote-error' : 'exam-error').textContent = error.message;
    if (['name', 'date', 'rangeNote'].includes(error.field)) { const input = el('exam-' + error.field); input.setAttribute('aria-invalid', 'true'); input.focus(); }
  }
  function open(exam = null, action = 'edit') {
    const course = selected(); if (!course) return;
    semesterId = store.data.selectedSemesterId; courseId = course.id; editingId = exam?.id ?? null; returnAction = action;
    clearError(); el('exam-status').textContent = '';
    const deleting = action === 'delete';
    el('exam-form').hidden = deleting; el('exam-delete').hidden = !deleting;
    el('exam-title').textContent = deleting ? '시험을 삭제할까요?' : exam ? '시험 수정' : '시험 추가';
    el('exam-context').textContent = '선택한 과목: ' + course.name;
    el('exam-delete-summary').textContent = deleting ? '“' + exam.name + '” 시험을 삭제합니다. 삭제한 시험은 되돌릴 수 없습니다.' : '';
    el('exam-name').value = exam?.name ?? ''; el('exam-date').value = exam?.date ?? '';
    el('exam-rangeNote').value = exam?.rangeNote ?? '';
    const choices = el('exam-units'); choices.replaceChildren();
    if (!course.units.length) choices.append(node('p', '단원이 없어요'));
    for (const unit of course.units) {
      const label = node('label'), checkbox = node('input');
      checkbox.type = 'checkbox'; checkbox.value = unit.id; checkbox.checked = !!exam?.unitIds.includes(unit.id);
      label.append(checkbox, node('span', unit.name)); choices.append(label);
    }
    dialog.showModal(); el(deleting ? 'cancel-exam-delete' : 'exam-name').focus();
  }
  el('add-exam').addEventListener('click', () => open());
  el('exam-form').addEventListener('submit', event => {
    event.preventDefault(); clearError();
    const input = { rangeNote: el('exam-rangeNote').value, name: el('exam-name').value, date: el('exam-date').value, unitIds: [...el('exam-units').querySelectorAll('input:checked')].map(c => c.value) };
    try {
      if (editingId) exams.edit(semesterId, courseId, editingId, input);
      else exams.add(semesterId, courseId, input);
      dialog.close(); el('exam-status').textContent = '시험이 저장되었습니다.';
    } catch (error) { report(error); }
  });
  el('confirm-exam-delete').addEventListener('click', () => {
    clearError();
    try { exams.remove(semesterId, courseId, editingId); dialog.close(); el('exam-status').textContent = '시험이 삭제되었습니다.'; }
    catch (error) { report(error); }
  });
  for (const id of ['cancel-exam', 'cancel-exam-delete']) el(id).addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const row = [...el('exam-list').children].find(item => item.dataset.examId === editingId);
    (row?.querySelector('[data-action="' + returnAction + '"]') ?? el('add-exam')).focus();
  });
  store.subscribe(() => { render(); el('exam-status').textContent = ''; }); render();
})();
