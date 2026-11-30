(() => {
  'use strict';
  const store = window.PuliStorage.workspace;
  const semesters = new window.PuliSemesters.Semesters(store);
  const byId = id => document.getElementById(id);
  const select = byId('semester-select'), dialog = byId('semester-dialog');
  const form = byId('semester-form'), name = byId('semester-name');
  let editingId = null;
  function selected() { return store.data?.semesters.find(s => s.id === store.data.selectedSemesterId); }
  function status(message, error = false) {
    byId('semester-status').textContent = message;
    byId('semester-status').classList.toggle('backup-error', error);
  }
  function render() {
    select.replaceChildren();
    const data = store.data;
    if (!data || !data.semesters.length || data.selectedSemesterId === null) {
      const option = new Option(data?.semesters.length ? '학기를 선택해 주세요' : '등록된 학기 없음', '');
      option.disabled = true; select.add(option);
    }
    for (const item of data?.semesters ?? []) select.add(new Option(item.name, item.id));
    select.value = data?.selectedSemesterId ?? '';
    select.disabled = !data?.semesters.length;
    byId('manage-semesters').disabled = !data;
    byId('semester-empty').hidden = !data || data.semesters.length > 0;
    byId('semester-context').textContent = selected() ? `현재 학기: ${selected().name}` : data ? '' : '저장 상태를 먼저 확인해 주세요.';
  }
  function view(mode, title) {
    byId('semester-menu').hidden = mode !== 'menu';
    form.hidden = mode !== 'form';
    byId('semester-delete').hidden = mode !== 'delete';
    byId('semester-dialog-title').textContent = title;
    byId('semester-error').textContent = '';
    name.removeAttribute('aria-invalid');
  }
  byId('manage-semesters').addEventListener('click', () => {
    view('menu', '학기 관리');
    byId('semester-manage-current').textContent = selected() ? `현재 학기: ${selected().name}` : '먼저 학기를 만들거나 목록에서 선택해 주세요.';
    byId('rename-semester').disabled = !selected();
    byId('delete-semester').disabled = !selected();
    dialog.showModal(); byId('new-semester').focus();
  });
  function edit(rename) {
    editingId = rename ? selected().id : null;
    view('form', rename ? '학기 이름 고치기' : '학기 만들기');
    name.value = rename ? selected().name : '';
    name.focus();
  }
  byId('new-semester').addEventListener('click', () => edit(false));
  byId('rename-semester').addEventListener('click', () => edit(true));
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      if (editingId) semesters.rename(editingId, name.value); else semesters.add(name.value);
      dialog.close(); status('학기가 저장되었습니다.');
    } catch (error) {
      byId('semester-error').textContent = error.message;
      name.setAttribute('aria-invalid', 'true');
      name.focus();
    }
  });
  byId('delete-semester').addEventListener('click', () => {
    const semester = selected(); editingId = semester.id;
    view('delete', '학기를 삭제할까요?');
    byId('semester-delete-summary').textContent = `“${semester.name}” 학기를 삭제합니다. 함께 삭제되는 과목 수: ${semester.courses.length}개. 이 학기에 속한 내용도 함께 삭제되며 되돌릴 수 없습니다.`;
    byId('cancel-semester-delete').focus();
  });
  byId('confirm-semester-delete').addEventListener('click', () => {
    try { semesters.remove(editingId); dialog.close(); status('학기가 삭제되었습니다.'); }
    catch (error) { byId('semester-error').textContent = error.message; }
  });
  for (const id of ['close-semester-manager', 'cancel-semester', 'cancel-semester-delete']) byId(id).addEventListener('click', () => dialog.close());
  select.addEventListener('change', () => {
    try { semesters.select(select.value); status('학기 선택이 저장되었습니다.'); }
    catch (error) { render(); status(error.message, true); }
  });
  store.subscribe(() => { render(); status(''); });
  render();
})();
