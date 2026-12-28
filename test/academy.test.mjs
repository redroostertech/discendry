import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deadline, pipProgress, pipScore, syncPip } from '../skills/discendry/scripts/academy.mjs';
const lessons = [
  { kind: 'module', id: 'a', group: 'one', parts: [{ id: 'first' }, { id: 'second' }] },
  { kind: 'project', id: 'b', parts: [{ id: 'build' }] },
];
const local = pipProgress(lessons, {
  modules: { a: { sections: ['first', 'first', 'unknown'] }, unknown: { checkPassed: true } },
});
test('Partial progress counts known IDs once', () => {
  assert.equal(pipScore(lessons, local).points, 10);
  assert.deepEqual(Object.keys(local.modules), ['a']);
});
test('Account union merges across projects and modules without losing local reads', async () => {
  const merged = await syncPip(lessons, local, async (path, data) => {
    assert.equal(data.v, 1);
    if (path === '/pip/learn/progress') {
      assert.deepEqual(data.modules.a.sections, ['first']);
      return {
        stored: 'account',
        progress: { modules: { a: { sections: ['second'], checkPassed: true } } },
      };
    }
    assert.equal(path, '/pip/learn/projects/b/step');
    return { stored: 'account', progress: { projects: { b: { steps: ['build'] } } } };
  });
  assert.equal(pipScore(lessons, merged).points, 260);
  assert.equal(pipScore(lessons, merged).finished, 1);
  assert.deepEqual(pipProgress(lessons, merged, local), merged);
});
test('Signed-out responses never count as account sync', async () => {
  await assert.rejects(
    syncPip(lessons, local, async () => ({ stored: 'browser', progress: local })),
    /Sign in/,
  );
  await assert.rejects(
    syncPip(lessons, local, async (_, p) => ({
      stored: p.modules ? 'account' : 'browser',
      progress: local,
    })),
    /incomplete/,
  );
});
test('Sprint dates keep Eastern wall time through both clock changes', () => {
  const due = (group, session, date) =>
    deadline({ group, session, kind: session ? 'assessment' : 'project' }, date).utc;
  assert.equal(due('S0', 'S0.1', '2026-03-02'), '2026-03-04T04:59:00.000Z');
  assert.equal(due('S0', '', '2026-03-02'), '2026-03-08T22:00:00.000Z');
  assert.equal(due('S1', 'S1.5', '2026-03-02'), '2026-03-20T03:59:00.000Z');
  assert.equal(due('S1', '', '2026-10-12'), '2026-11-01T23:00:00.000Z');
  assert.throws(() => due('S0', '', '2026-03-03'), /Monday/);
});
import { validate } from '../skills/discendry/scripts/course.mjs';
test('Student links are limited to eligible activities and HTTPS', () => {
  const l = {
    id: 'task',
    title: 'Task',
    body: 'Read',
    goal: 'Show',
    practice: 'Try',
    evidence: 'Explain',
    sources: [{ title: 'Original' }],
    questions: [],
    kind: 'assessment',
    handoff: { web: 'https://example.org/form' },
  };
  const course = { version: 1, id: 'codewithmike', title: 'Course', summary: 'Test', lessons: [l] };
  validate(course);
  l.handoff.web = 'javascript:void(0)';
  assert.throws(() => validate(course), /handoff/);
  l.kind = 'homework';
  assert.throws(() => validate(course), /submission/);
});
