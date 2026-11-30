const test = require('node:test');
const assert = require('node:assert/strict');
const { KEY, LIMIT, empty, parse, counts, Store, workspace } = require('../assets/storage.js');

function memory(initial) {
  const values = new Map(initial === undefined ? [] : [[KEY, initial]]);
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('first load saves only the app key; export and import round-trip', () => {
  const storage = memory();
  storage.setItem('other-app', 'keep');
  const store = new Store(() => storage);
  assert.deepEqual(store.load(), empty());
  assert.deepEqual(parse(JSON.stringify(store.data, null, 2)), empty());
  assert.deepEqual(parse('\uFEFF' + JSON.stringify(empty())), empty());
  assert.equal(storage.getItem('other-app'), 'keep');
  assert.deepEqual(new Store(() => storage).load(), empty());
});

test('reject invalid JSON, schema, version, extra fields and unsupported course data', () => {
  const values = ['{bad', 'null', '[]', '{}', JSON.stringify({ ...empty(), version: 99 }),
    JSON.stringify({ ...empty(), semesters: {} }), JSON.stringify({ ...empty(), extra: 1 }),
    JSON.stringify({ ...empty(), semesters: [{ id: 'sample' }] }),
    JSON.stringify({ ...empty(), selectedCourseId: 'missing' })];
  for (const value of values) assert.throws(() => parse(value));
  assert.throws(() => parse(' '.repeat(LIMIT + 1)), /2MB/);
});

test('damaged stored data remains intact until explicit recovery', () => {
  const storage = memory('{damaged');
  const store = new Store(() => storage);
  assert.throws(() => store.load());
  assert.equal(store.raw, '{damaged');
  assert.equal(storage.getItem(KEY), '{damaged');
  assert.equal(store.data, null);
  store.save(empty());
  assert.deepEqual(parse(storage.getItem(KEY)), empty());
});

test('quota and permission failures preserve the prior data and memory', () => {
  for (const name of ['QuotaExceededError', 'SecurityError']) {
    const original = JSON.stringify(empty(), null, 2);
    const storage = memory(original);
    const store = new Store(() => storage);
    store.load();
    storage.setItem = () => { const error = new Error('denied'); error.name = name; throw error; };
    assert.throws(() => store.save(empty()), error => error.code === 'storage');
    assert.equal(storage.getItem(KEY), original);
    assert.equal(store.raw, original);
    assert.deepEqual(store.data, empty());
  }
});

test('unavailable localStorage cannot be overwritten', () => {
  const store = new Store(() => { throw new Error('blocked'); });
  assert.throws(() => store.load(), /접근/);
  assert.equal(store.hasRead, false);
  assert.throws(() => store.save(empty()), /먼저/);
});

test('other-window changes are detected before writing', () => {
  const storage = memory();
  const store = new Store(() => storage);
  store.load();
  storage.setItem(KEY, 'changed elsewhere');
  assert.throws(() => store.save(empty()), error => error.code === 'conflict');
  assert.equal(storage.getItem(KEY), 'changed elsewhere');
});

test('invalid replacement never changes existing storage', () => {
  const storage = memory();
  const store = new Store(() => storage);
  store.load();
  const original = storage.getItem(KEY);
  assert.throws(() => store.save({ ...empty(), version: 99 }));
  assert.equal(storage.getItem(KEY), original);
});

const oldBackup = () => ({ ...empty(), version: 1 });
const fixture = () => ({
  ...empty(), selectedSemesterId: 's1', selectedCourseId: 'c1',
  semesters: [
    { id: 's1', name: '시험 학기 1', courses: [
      { id: 'c1', name: '가상 과목 1', grade: '1학년', classCount: 2, units: [{ id: 'u1', name: '가상 단원' }] },
      { id: 'c2', name: '가상 과목 2', grade: '2학년', classCount: 1, units: [] }
    ] },
    { id: 's2', name: '시험 학기 2', courses: [
      { id: 'c3', name: '가상 과목 1', grade: '1학년', classCount: 3, units: [] }
    ] }
  ]
});

test('v1 load and export convert memory only, preserving original bytes', () => {
  const raw = JSON.stringify(oldBackup(), null, 2);
  const storage = memory(raw);
  const store = new Store(() => storage);
  assert.deepEqual(store.load(), empty());
  assert.equal(store.data.version, 2);
  assert.equal(store.raw, raw);
  assert.equal(storage.getItem(KEY), raw);
  const exported = JSON.stringify(store.data);
  assert.equal(JSON.parse(exported).version, 2);
  assert.equal(storage.getItem(KEY), raw);
  store.load();
  assert.equal(storage.getItem(KEY), raw);
});

test('v1 import explicitly saved as v2 with no sample data', () => {
  const storage = memory(JSON.stringify(fixture()));
  const store = new Store(() => storage);
  store.load();
  const imported = parse(JSON.stringify(oldBackup()));
  assert.equal(store.data.semesters.length, 2); // Parsing is not confirmation.
  store.save(imported);
  assert.deepEqual(JSON.parse(storage.getItem(KEY)), empty());
});

test('v2 roundtrip retains semesters, courses, units and selections', () => {
  const storage = memory();
  const store = new Store(() => storage);
  store.load();
  store.save(fixture());
  assert.deepEqual(new Store(() => storage).load(), fixture());
  assert.deepEqual(parse(JSON.stringify(store.data)), fixture());
  assert.deepEqual(counts(store.data), { semesters: 2, courses: 3 });
});

test('invalid nested fields, duplicate IDs and dangling selections are rejected', () => {
  const edits = [
    d => { d.semesters[0].unexpected = 'discard forbidden'; },
    d => { d.semesters[0].courses[0].student = 'forbidden field'; },
    d => { delete d.semesters[0].courses[0].grade; },
    d => { d.semesters[0].courses[0].classCount = 1.5; },
    d => { d.semesters[0].courses[0].classCount = 0; },
    d => { d.semesters[0].courses[0].classCount = '2'; },
    d => { d.semesters[0].courses[0].units[0].name = ' '; },
    d => { d.semesters[0].courses[0].units[0].id = 'c1'; },
    d => { d.semesters[1].courses[0].id = 'c1'; },
    d => { d.semesters[1].name = '시험 학기 1'; },
    d => { d.semesters[0].courses[1].name = '가상 과목 1'; },
    d => { d.selectedSemesterId = 'missing'; },
    d => { d.selectedCourseId = 'c3'; },
    d => { d.selectedSemesterId = null; },
    d => { d.semesters[0].courses = null; },
    d => { d.version = 1; }
  ];
  for (const edit of edits) {
    const data = fixture(); edit(data);
    assert.throws(() => parse(JSON.stringify(data)));
  }
});

test('empty selections and empty lists are valid without invented defaults', () => {
  const data = fixture(); data.selectedSemesterId = null; data.selectedCourseId = null;
  assert.deepEqual(parse(JSON.stringify(data)), data);
  assert.deepEqual(counts(empty()), { semesters: 0, courses: 0 });
});

test('failed v1 conversion save preserves v1 bytes and prior memory', () => {
  const raw = JSON.stringify(oldBackup(), null, 2);
  const storage = memory(raw), store = new Store(() => storage);
  store.load();
  storage.setItem = () => { const error = new Error(); error.name = 'QuotaExceededError'; throw error; };
  assert.throws(() => store.save(fixture()));
  assert.equal(store.raw, raw);
  assert.equal(storage.getItem(KEY), raw);
  assert.deepEqual(store.data, empty());
});

test('shared state is one store and saved snapshots cannot be accidentally mutated', () => {
  assert.ok(workspace instanceof Store);
  assert.equal(workspace, require('../assets/storage.js').workspace);
  const storage = memory(), store = new Store(() => storage);
  store.load();
  const input = fixture(); store.save(input);
  input.semesters[0].name = 'changed input';
  assert.deepEqual(store.data, fixture());
  assert.ok(Object.isFrozen(store.data.semesters[0].courses[0]));
  assert.throws(() => store.data.semesters.push({}));
});

test('oversized v2 save is rejected before any write', () => {
  const storage = memory(), store = new Store(() => storage);
  store.load();
  const raw = store.raw, data = fixture();
  data.semesters[0].name = 'x'.repeat(LIMIT);
  assert.throws(() => store.save(data), /2MB/);
  assert.equal(storage.getItem(KEY), raw);
});
