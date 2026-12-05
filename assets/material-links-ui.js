(() => {
  'use strict';
  const store = window.PuliStorage.workspace, links = new window.PuliMaterialLinks.MaterialLinks(store);
  const el = id => document.getElementById(id), dialog = el('material-dialog');
  let semesterId, courseId, editingId, returnAction;
  const selected = () => store.data?.semesters.find(s => s.id === store.data.selectedSemesterId)?.courses.find(c => c.id === store.data.selectedCourseId);
  function render() {
    const course = selected(), list = el('material-list');
    el('add-material').disabled = !course;
    for (const field of ['title', 'url', 'unitId', 'memo']) el('material-' + field).disabled = !course;
    el('save-material').disabled = !course;
    el('material-empty').hidden = !!course?.materialLinks.length;
    el('material-empty').textContent = course ? '링크를 추가해 주세요' : '과목을 먼저 선택해 주세요';
    list.replaceChildren();
    for (const material of course?.materialLinks ?? []) {
      const row = document.createElement('li'); row.className = 'material-row'; row.dataset.materialId = material.id;
      const name = document.createElement('a'); name.className = 'material-title'; name.textContent = material.title; name.href = material.url; name.target = '_blank'; name.rel = 'noopener noreferrer';
      const details = document.createElement('div'); details.className = 'material-details';
      for (const value of [material.url, course.units.find(unit => unit.id === material.unitId)?.name ?? '연결 안 함', material.memo]) { const p = document.createElement('p'); p.textContent = value; details.append(p); }
      const actions = document.createElement('div'); actions.className = 'assessment-actions';
      for (const [action, label] of [['edit', '수정'], ['delete', '삭제']]) {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.dataset.action = action;
        button.setAttribute('aria-label', `${material.title} ${label}`);
        button.addEventListener('click', () => open(material, action)); actions.append(button);
      }
      row.append(name, details, actions); list.append(row);
    }
  }
  const fields = ['title', 'url', 'unitId', 'memo'];
  function clearErrors() {
    el('material-error').textContent = '';
    for (const field of fields) { el('material-' + field + '-error').textContent = ''; el('material-' + field).removeAttribute('aria-invalid'); }
  }
  function report(error) {
    const field = fields.includes(error.field) ? error.field : null;
    el(field ? 'material-' + field + '-error' : 'material-error').textContent = error.message;
    if (field) { el('material-' + field).setAttribute('aria-invalid', 'true'); el('material-' + field).focus(); }
  }
  function open(material = null, action = 'edit') {
    const course = selected(); if (!course) return;
    semesterId = store.data.selectedSemesterId; courseId = course.id; editingId = material?.id ?? null; returnAction = action;
    clearErrors(); el('material-status').textContent = '';
    el('material-dialog-context').textContent = `선택한 과목: ${course.name}`;
    const deleting = action === 'delete';
    el('material-form').hidden = deleting; el('material-delete').hidden = !deleting;
    el('material-dialog-title').textContent = deleting ? '링크를 삭제할까요?' : material ? '링크 수정' : '링크 추가';
    if (deleting) {
      el('material-delete-summary').textContent = '“' + material.title + '” 링크를 삭제합니다. 삭제한 링크는 되돌릴 수 없습니다.';
    } else {
      el('material-unitId').replaceChildren(new Option('연결 안 함', ''));
      for (const unit of course.units) el('material-unitId').add(new Option(unit.name, unit.id));
      for (const field of fields) el('material-' + field).value = material?.[field] ?? '';
    }
    dialog.showModal(); el(deleting ? 'cancel-material-delete' : 'material-title').focus();
  }
  el('add-material').addEventListener('click', () => open());
  el('material-form').addEventListener('submit', event => {
    event.preventDefault(); clearErrors();
    try {
      const input = Object.fromEntries(fields.map(field => [field, el('material-' + field).value]));
      input.unitId ||= null;
      links.save(semesterId, courseId, editingId, input);
      dialog.close(); el('material-status').textContent = '링크가 저장되었습니다.';
    } catch (error) { report(error); }
  });
  el('confirm-material-delete').addEventListener('click', () => {
    clearErrors();
    try { links.remove(semesterId, courseId, editingId); dialog.close(); el('material-status').textContent = '링크가 삭제되었습니다.'; }
    catch (error) { report(error); }
  });
  for (const id of ['cancel-material', 'cancel-material-delete']) el(id).addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const row = [...el('material-list').children].find(item => item.dataset.materialId === editingId);
    (row?.querySelector(`[data-action="${returnAction}"]`) ?? el('add-material')).focus();
  });
  store.subscribe(() => { render(); el('material-status').textContent = ''; }); render();
})();
