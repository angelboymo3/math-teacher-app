(() => {
  'use strict';
  const store = window.PuliStorage.workspace, units = new window.PuliUnits.Units(store);
  const el = id => document.getElementById(id), dialog = el('unit-dialog');
  let semesterId, courseId, editingId, returnAction;
  const selected = () => store.data?.semesters.find(s => s.id === store.data.selectedSemesterId)?.courses.find(c => c.id === store.data.selectedCourseId);
  function render() {
    const course = selected(), list = el('unit-list');
    el('add-unit').disabled = !course;
    el('unit-name').disabled = !course;
    el('save-unit').disabled = !course;
    el('unit-empty').hidden = !!course?.units.length;
    el('unit-empty').textContent = course ? '단원을 추가해 주세요' : '과목을 먼저 선택해 주세요.';
    list.replaceChildren();
    for (const unit of course?.units ?? []) {
      const row = document.createElement('li'); row.className = 'unit-row'; row.dataset.unitId = unit.id;
      const name = document.createElement('span'); name.className = 'unit-name'; name.textContent = unit.name;
      const actions = document.createElement('div'); actions.className = 'assessment-actions';
      for (const [action, label] of [['edit', '수정'], ['delete', '삭제']]) {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.dataset.action = action;
        button.setAttribute('aria-label', `${unit.name} ${label}`);
        button.addEventListener('click', () => open(unit, action)); actions.append(button);
      }
      row.append(name, actions); list.append(row);
    }
  }
  function clearErrors() {
    el('unit-name-error').textContent = ''; el('unit-error').textContent = ''; el('unit-name').removeAttribute('aria-invalid');
  }
  function report(error) {
    el(error.field === 'name' ? 'unit-name-error' : 'unit-error').textContent = error.message;
    if (error.field === 'name') { el('unit-name').setAttribute('aria-invalid', 'true'); el('unit-name').focus(); }
  }
  function open(unit = null, action = 'edit') {
    const course = selected(); if (!course) return;
    semesterId = store.data.selectedSemesterId; courseId = course.id; editingId = unit?.id ?? null; returnAction = action;
    clearErrors(); el('unit-status').textContent = '';
    el('unit-dialog-context').textContent = `선택한 과목: ${course.name}`;
    const deleting = action === 'delete';
    el('unit-form').hidden = deleting; el('unit-delete').hidden = !deleting;
    el('unit-dialog-title').textContent = deleting ? '단원을 삭제할까요?' : unit ? '단원 이름 수정' : '단원 추가';
    if (deleting) {
      const count = course.assessmentAreas.filter(area => area.unitIds.includes(unit.id)).length;
      el('unit-delete-summary').textContent = `“${unit.name}” 단원을 삭제합니다. 평가영역 ${count}개, 진도 ${course.progress.filter(item => item.unitId === unit.id).length}칸, 시험 ${course.exams.filter(exam => exam.unitIds.includes(unit.id)).length}개 범위에서 빠져요. 평가영역과 시험은 남고, 해당 진도 기록은 지워집니다. 링크 ${course.materialLinks.filter(link => link.unitId === unit.id).length}개의 단원 연결이 해제돼요. 삭제한 단원은 되돌릴 수 없습니다.`;
    } else el('unit-name').value = unit?.name ?? '';
    dialog.showModal(); el(deleting ? 'cancel-unit-delete' : 'unit-name').focus();
  }
  el('add-unit').addEventListener('click', () => open());
  el('unit-form').addEventListener('submit', event => {
    event.preventDefault(); clearErrors();
    try {
      if (editingId) units.edit(semesterId, courseId, editingId, el('unit-name').value);
      else units.add(semesterId, courseId, el('unit-name').value);
      dialog.close(); el('unit-status').textContent = '단원이 저장되었습니다.';
    } catch (error) { report(error); }
  });
  el('confirm-unit-delete').addEventListener('click', () => {
    clearErrors();
    try { units.remove(semesterId, courseId, editingId); dialog.close(); el('unit-status').textContent = '단원이 삭제되었습니다.'; }
    catch (error) { report(error); }
  });
  for (const id of ['cancel-unit', 'cancel-unit-delete']) el(id).addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const row = [...el('unit-list').children].find(item => item.dataset.unitId === editingId);
    (row?.querySelector(`[data-action="${returnAction}"]`) ?? el('add-unit')).focus();
  });
  store.subscribe(() => { render(); el('unit-status').textContent = ''; }); render();
})();
