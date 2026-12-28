import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { pipProgress, pipScore } from '../skills/discendry/scripts/academy.mjs';
const require = createRequire(import.meta.url);
const [web, dir] = process.argv.slice(2);
const academy = require(resolve(web, 'services/pip-academy.service.js'));
const projects = require(resolve(web, 'services/pip-academy-projects.service.js'));
const { lessons } = require(resolve(dir, 'pip-academy.json'));
let progress = pipProgress(lessons);
let cases = 0;
function compare() {
  const actual = pipScore(lessons, progress),
    a = academy.score(progress),
    b = projects.score(progress);
  for (const k of ['completed', 'points', 'checksPassed']) assert.equal(actual[k], a[k]);
  for (const k of ['finished', 'stepsDone']) assert.equal(actual[k], b[k]);
  assert.equal(actual.level, a.level.name);
  assert.deepEqual(
    Object.keys(a.modules).sort(),
    lessons
      .filter((l) => l.kind === 'module')
      .map((l) => l.id)
      .sort(),
  );
  assert.deepEqual(
    Object.keys(b.projects).sort(),
    lessons
      .filter((l) => l.kind !== 'module')
      .map((l) => l.id)
      .sort(),
  );
  for (const [id, m] of Object.entries(a.modules))
    assert.equal(actual.complete.has(id), m.complete, id);
  for (const [id, p] of Object.entries(b.projects))
    assert.equal(actual.complete.has(id), p.finished, id);
  cases++;
}
compare();
for (const l of lessons) {
  const mod = l.kind === 'module';
  for (const p of [...l.parts, null]) {
    progress = pipProgress(
      lessons,
      progress,
      mod
        ? { modules: { [l.id]: { sections: [p?.id], checkPassed: !p } } }
        : { projects: { [l.id]: { steps: [p?.id], built: !p } } },
    );
    compare();
  }
}
console.log(cases, 'matching states', pipScore(lessons, progress).points, 'points');
