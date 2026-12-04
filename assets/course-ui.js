(() => {
  'use strict';
  const store = window.PuliStorage.workspace, courses = new window.PuliCourses.Courses(store);
  const byId = id => document.getElementById(id);
  const select = byId('course-select'), dialog = byId('course-dialog'), form = byId('course-form');
  let semesterId = null, editingId = null;
  const semester = () => store.data?.semesters.find(s => s.id === store.data.selectedSemesterId);
  const selected = () => semester()?.courses.find(c => c.id === store.data.selectedCourseId);
  function status(message, error = false) {
    byId('course-status').textContent = message;
    byId('course-status').classList.toggle('backup-error', error);
  }
  function render() {
    const current = semester(), course = selected();
    select.replaceChildren();
    if (!course) { const option = new Option(current?.courses.length ? '과목을 선택해 주세요' : '등록된 과목 없음', ''); option.disabled = true; select.add(option); }
    for (const item of current?.courses ?? []) select.add(new Option(item.name, item.id));
    select.value = course?.id ?? ''; select.disabled = !current?.courses.length;
    byId('manage-courses').disabled = !current;
    byId('course-empty').hidden = !current || current.courses.length > 0;
    byId('course-context').textContent = course ? `현재 과목: ${course.name} · ${course.grade} · ${course.classCount}개 학급` : current ? '' : '학기를 먼저 만들거나 선택해 주세요.';
    for (const label of document.querySelectorAll('.course-tab-context')) label.textContent = course ? `선택한 과목: ${course.name}` : current ? '과목을 추가하거나 선택해 주세요.' : '학기를 먼저 선택해 주세요.';
  }
  function view(mode, title) {
    byId('course-menu').hidden = mode !== 'menu'; form.hidden = mode !== 'form';
    byId('course-delete').hidden = mode !== 'delete';
    byId('course-dialog-title').textContent = title; byId('course-error').textContent = '';
  }
  byId('manage-courses').addEventListener('click', () => {
    semesterId = semester().id; view('menu', '과목 관리');
    byId('course-manage-current').textContent = selected() ? `현재 과목: ${selected().name}` : '이 학기에 과목을 추가해 주세요.';
    byId('edit-course').disabled = !selected(); byId('delete-course').disabled = !selected();
    dialog.showModal(); byId('new-course').focus();
  });
  function edit(existing) {
    const course = existing ? selected() : null; editingId = course?.id ?? null;
    view('form', existing ? '과목 수정' : '과목 만들기');
    byId('course-name').value = course?.name ?? ''; byId('course-grade').value = course?.grade ?? '';
    byId('course-count').value = course?.classCount ?? ''; byId('course-name').focus();
  }
  byId('new-course').addEventListener('click', () => edit(false));
  byId('edit-course').addEventListener('click', () => edit(true));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const input = { name: byId('course-name').value, grade: byId('course-grade').value, classCount: byId('course-count').value };
    try {
      if (editingId) {
        const saved = courses.edit(semesterId, editingId, input, ({ classes, progressCount, studentCount, scoreCount }) => window.confirm(
          `끝 반 ${classes.map(item => item.name).join(', ')}과 해당 반의 진도 ${progressCount}개, 학생 ${studentCount}명, 점수 ${scoreCount}칸(0점 포함)을 삭제합니다. 계속할까요? 취소하면 과목 수정도 저장하지 않습니다.`
        ));
        if (!saved) return;
      } else courses.add(semesterId, input);
      dialog.close(); status('과목이 저장되었습니다.');
    } catch (error) { byId('course-error').textContent = error.message; }
  });
  byId('delete-course').addEventListener('click', () => {
    const course = selected(); editingId = course.id; view('delete', '과목을 삭제할까요?');
    byId('course-delete-summary').textContent = `“${course.name}” 과목과 이 과목에 속한 단원 ${course.units.length}개, 평가영역 ${course.assessmentAreas.length}개를 삭제합니다. 삭제한 내용은 되돌릴 수 없습니다.`;
    byId('cancel-course-delete').focus();
  });
  byId('confirm-course-delete').addEventListener('click', () => {
    try { courses.remove(semesterId, editingId); dialog.close(); status('과목이 삭제되었습니다.'); }
    catch (error) { byId('course-error').textContent = error.message; }
  });
  for (const id of ['close-course-manager', 'cancel-course', 'cancel-course-delete']) byId(id).addEventListener('click', () => dialog.close());
  select.addEventListener('change', () => {
    try { courses.select(semester().id, select.value); status('과목 선택이 저장되었습니다.'); }
    catch (error) { render(); status(error.message, true); }
  });
  store.subscribe(() => { render(); status(''); }); render();
})();
