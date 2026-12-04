(() => {
  'use strict';
  const store = window.PuliStorage.workspace, plan = new window.PuliAssessmentPlan.AssessmentPlan(store);
  const el = id => document.getElementById(id), dialog = el('assessment-dialog');
  const fields = ['name', 'weight', 'maxScore', 'achievementNotes'];
  let semesterId = null, courseId = null, editingId = null, returnAction = 'edit';
  const selected = () => store.data?.semesters.find(s => s.id === store.data.selectedSemesterId)?.courses.find(c => c.id === store.data.selectedCourseId);
  function node(tag, className, text) {
    const element = document.createElement(tag); element.className = className; element.textContent = text; return element;
  }
  function render() {
    const course = selected(), list = el('assessment-list');
    el('add-assessment').disabled = !course;
    el('assessment-empty').hidden = !!course?.assessmentAreas.length;
    el('assessment-empty').textContent = course ? "아직 평가영역이 없어요. '영역 추가'로 첫 영역을 만들어 보세요." : '과목을 먼저 선택해 주세요.';
    const total = course ? plan.total(store.data.selectedSemesterId, course.id) : 0;
    el('assessment-total').textContent = `반영 비율 합계: ${total}%`;
    el('assessment-warning').hidden = !course || total === 100;
    el('assessment-warning').textContent = course && total !== 100 ? `합계가 100%가 아니에요(현재 ${total}%). 저장은 되지만 확인해 주세요.` : '';
    list.replaceChildren();
    for (const area of course?.assessmentAreas ?? []) {
      const row = node('li', 'assessment-row', ''); row.dataset.areaId = area.id;
      const details = node('div', 'assessment-details', '');
      details.append(node('h3', 'assessment-name', area.name));
      const notes = node('p', 'assessment-notes', '');
      notes.append(node('span', 'assessment-note-label', '성취수준 메모'), node('span', '', area.achievementNotes || '입력하지 않음'));
      details.append(notes);
      const numbers = node('dl', 'assessment-numbers', '');
      for (const [label, value] of [['반영 비율', `${area.weight}%`], ['만점', `${area.maxScore}점`]]) {
        const pair = node('div', '', ''); pair.append(node('dt', '', label), node('dd', '', value)); numbers.append(pair);
      }
      const actions = node('div', 'assessment-actions', '');
      for (const [action, label] of [['edit', '수정'], ['delete', '삭제']]) {
        const button = node('button', '', label); button.type = 'button'; button.dataset.action = action;
        button.setAttribute('aria-label', `${area.name} ${label}`);
        button.addEventListener('click', () => open(area, action)); actions.append(button);
      }
      row.append(details, numbers, actions); list.append(row);
    }
  }
  function clearErrors() {
    el('assessment-error').textContent = '';
    for (const field of fields) { el(`assessment-${field}-error`).textContent = ''; el(`assessment-${field}`).removeAttribute('aria-invalid'); }
  }
  function report(error) {
    if (fields.includes(error.field)) {
      el(`assessment-${error.field}-error`).textContent = error.message;
      const input = el(`assessment-${error.field}`); input.setAttribute('aria-invalid', 'true'); input.focus();
    } else { el('assessment-error').textContent = error.message; }
  }
  function open(area = null, action = 'edit') {
    const course = selected(); if (!course) return;
    semesterId = store.data.selectedSemesterId; courseId = course.id; editingId = area?.id ?? null; returnAction = action;
    clearErrors(); el('assessment-status').textContent = '';
    el('assessment-dialog-context').textContent = `선택한 과목: ${course.name}`;
    const deleting = action === 'delete';
    el('assessment-form').hidden = deleting; el('assessment-delete').hidden = !deleting;
    el('assessment-dialog-title').textContent = deleting ? '평가영역을 삭제할까요?' : area ? '평가영역 수정' : '영역 추가';
    if (deleting) el('assessment-delete-summary').textContent = `“${area.name}” 평가영역과 점수 ${course.scores.filter(item => item.assessmentAreaId === area.id).length}칸(0점 포함)을 삭제합니다. 연결 단원 정보도 함께 지워지며, 단원 자체는 남습니다. 삭제한 내용은 되돌릴 수 없습니다.`;
    else for (const field of fields) el(`assessment-${field}`).value = area?.[field] ?? '';
    dialog.showModal(); el(deleting ? 'cancel-assessment-delete' : 'assessment-name').focus();
  }
  el('add-assessment').addEventListener('click', () => open());
  el('assessment-form').addEventListener('submit', event => {
    event.preventDefault(); clearErrors();
    const input = Object.fromEntries(fields.map(field => [field, el(`assessment-${field}`).value]));
    try {
      if (editingId) plan.edit(semesterId, courseId, editingId, input); else plan.add(semesterId, courseId, input);
      dialog.close(); el('assessment-status').textContent = '평가영역이 저장되었습니다.';
    } catch (error) { report(error); }
  });
  el('confirm-assessment-delete').addEventListener('click', () => {
    clearErrors();
    try { plan.remove(semesterId, courseId, editingId); dialog.close(); el('assessment-status').textContent = '평가영역이 삭제되었습니다.'; }
    catch (error) { report(error); }
  });
  for (const id of ['cancel-assessment', 'cancel-assessment-delete']) el(id).addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const row = [...el('assessment-list').children].find(item => item.dataset.areaId === editingId);
    (row?.querySelector(`[data-action="${returnAction}"]`) ?? el('add-assessment')).focus();
  });
  store.subscribe(() => { render(); el('assessment-status').textContent = ''; }); render();
})();
