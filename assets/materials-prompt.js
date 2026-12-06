(function (root) {
  'use strict';
  const endings = {
    'Claude 대화': 'HTML 페이지 하나로 만들어 링크로 열 수 있게 해 주세요',
    'Codex': 'index.html 한 파일로 만들고 로컬에서 열어 확인해 주세요',
    '아무 도구나': '브라우저에서 사용할 수 있는 수업자료로 만들어 주세요'
  };
  function build(input) {
    const errors = {}, values = {};
    for (const [key, label, limit] of [['unit', '단원', 100], ['goal', '학습 목표', 1000], ['format', '형식', 100], ['level', '난이도', 50]]) {
      const raw = String(input[key] ?? ''); values[key] = raw.trim();
      if (!values[key]) errors[key] = `${label}: 입력하거나 선택해 주세요.`;
      else if (Array.from(raw).length > limit) errors[key] = `${label}: ${limit.toLocaleString('ko-KR')}자 이하로 입력해 주세요.`;
    }
    if (Object.keys(errors).length) return { errors, text: '' };
    return { errors, text: `다음 조건에 맞는 수학 수업자료를 만들어 주세요.\n단원: ${values.unit}\n학습 목표: ${values.goal}\n형식: ${values.format}\n난이도: ${values.level}\n학생 개인정보를 사용하지 마세요.\n${endings[input.tool] ?? endings['아무 도구나']}` };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { build, endings }; return; }
  const el = id => document.getElementById('prompt-' + id), store = root.PuliStorage.workspace;
  const form = el('form'), choices = ['unit', 'format', 'level'];
  let revision = 0, context, restoring = false;
  function clear() {
    revision++; el('result').hidden = true; el('output').value = ''; el('status').textContent = ''; el('copy').disabled = false;
    form.querySelectorAll('[aria-invalid]').forEach(node => node.removeAttribute('aria-invalid'));
    form.querySelectorAll('.assessment-field-error').forEach(node => { node.textContent = ''; });
    for (const key of choices) { const custom = el(key).value === 'custom'; el(key + '-custom-wrap').hidden = !custom; el(key + '-custom').disabled = !custom; }
  }
  function reset() { form.reset(); clear(); }
  function sync() {
    const data = store.data, course = data?.semesters.find(s => s.id === data.selectedSemesterId)?.courses.find(c => c.id === data.selectedCourseId);
    const next = JSON.stringify([data?.selectedSemesterId, course?.id, course?.units]);
    if (next === context) return;
    context = next; reset();
    el('unit').replaceChildren(new Option('단원 선택 안내', ''));
    for (const unit of course?.units ?? []) el('unit').add(new Option(unit.name, unit.id));
    el('unit').add(new Option('직접 입력', 'custom'));
  }
  form.addEventListener('input', clear); form.addEventListener('change', clear);
  form.addEventListener('submit', event => {
    event.preventDefault(); clear();
    const input = { goal: el('goal').value, tool: el('tool').value }, targets = { goal: 'goal' };
    for (const key of choices) {
      const select = el(key); targets[key] = select.value === 'custom' ? key + '-custom' : key;
      input[key] = select.value === 'custom' ? el(targets[key]).value : select.value ? select.selectedOptions[0].textContent : '';
    }
    const result = build(input);
    for (const [key, message] of Object.entries(result.errors)) {
      el(targets[key] + '-error').textContent = message; el(targets[key]).setAttribute('aria-invalid', 'true');
    }
    if (Object.keys(result.errors).length) { el(targets[Object.keys(result.errors)[0]]).focus(); return; }
    el('output').value = result.text; el('result').hidden = false; el('status').textContent = '요청문이 완성되었습니다. 복사해서 사용해 주세요.';
  });
  el('copy').addEventListener('click', async () => {
    const current = revision, text = el('output').value; if (!text) return;
    el('copy').disabled = true;
    try {
      await navigator.clipboard.writeText(text);
      if (current === revision) el('status').textContent = '요청문을 복사했습니다.';
    } catch {
      if (current === revision) { el('status').textContent = '복사하지 못했습니다. 요청문을 선택해 직접 복사해 주세요.'; el('output').focus(); el('output').select(); }
    } finally { if (current === revision) el('copy').disabled = false; }
  });
  // 복원 버튼의 기존 저장 처리가 성공한 뒤에만 같은 과목의 초안도 지운다.
  document.getElementById('confirm-restore').addEventListener('click', () => {
    restoring = true; queueMicrotask(() => { restoring = false; });
  }, true);
  store.subscribe(() => { sync(); if (restoring) reset(); }); sync();
})(globalThis);
