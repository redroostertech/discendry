import {
  renameSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  lstatSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const text = (s) => typeof s === 'string' && s.trim().length > 0;
const list = (v) => Array.isArray(v) && v.length > 0;
function requireThat(ok, message) {
  if (!ok) throw new Error(message);
}
function fields(obj, names) {
  requireThat(obj && typeof obj === 'object' && !Array.isArray(obj), 'Expected an object');
  for (const k of Object.keys(obj)) requireThat(names.includes(k), 'Unexpected field: ' + k);
}
function id(s) {
  requireThat(text(s) && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s), 'Use lowercase slug IDs');
}
export function validate(c) {
  fields(c, ['version', 'id', 'title', 'summary', 'lessons', 'format']);
  if ('format' in c)
    requireThat(
      c.format === 'guided' && !['pip-academy', 'codewithmike', 'codewithmike-s0'].includes(c.id),
      'Invalid course format',
    );
  id(c.id);
  requireThat(
    c.version === 1 && text(c.title) && text(c.summary) && list(c.lessons),
    'Invalid course ' + c.id,
  );
  const ids = new Set();
  for (const l of c.lessons) {
    fields(l, [
      'id',
      'title',
      'goal',
      'body',
      'practice',
      'evidence',
      'recall',
      'questions',
      'sources',
      'kind',
      'group',
      'session',
      'track',
      'policy',
      'bundle',
      'requires',
      'parts',
      'handoff',
    ]);
    id(l.id);
    requireThat(!ids.has(l.id), 'Duplicate lesson ' + l.id);
    ids.add(l.id);
    for (const k of ['kind', 'group', 'policy', 'recall'])
      if (k in l) requireThat(text(l[k]), 'Invalid ' + k);
    if (l.track)
      requireThat(['shared', 'mobile', 'web'].includes(l.track), 'Invalid track ' + l.id);
    if (l.handoff) {
      requireThat(
        ['codewithmike', 'codewithmike-s0'].includes(c.id) &&
          ['assessment', 'project', 'walkthrough'].includes(l.kind),
        'Invalid submission activity',
      );
      fields(l.handoff, ['web', 'mobile']);
      for (const value of Object.values(l.handoff)) {
        const url = new URL(value);
        requireThat(
          text(value) && url.protocol === 'https:' && !url.username && !url.password,
          'Invalid handoff link',
        );
      }
    }
    if (l.bundle) {
      fields(l.bundle, ['names', 'data']);
      requireThat(
        list(l.bundle.names) &&
          l.bundle.names.every(text) &&
          text(l.bundle.data) &&
          l.bundle.data.startsWith('UEsD'),
        'Invalid bundle',
      );
    }
    if (l.requires) l.requires.forEach(id);
    if (l.parts) {
      const seen = new Set();
      for (const part of l.parts) {
        fields(part, ['id', 'body']);
        id(part.id);
        requireThat(!seen.has(part.id) && text(part.body), 'Invalid part ' + part.id);
        seen.add(part.id);
      }
    }
    for (const k of ['title', 'goal', 'body', 'practice', 'evidence'])
      requireThat(text(l[k]), l.id + ' needs ' + k);
    requireThat(
      list(l.sources) && Array.isArray(l.questions),
      'Missing sources or questions array in ' + l.id,
    );
    for (const s of l.sources) {
      fields(s, ['title', 'url']);
      requireThat(text(s.title), 'Missing source title');
      if (s.url !== undefined) {
        const u = new URL(s.url);
        requireThat(
          text(s.url) && u.protocol === 'https:' && !u.username && !u.password,
          'Expected a public HTTPS source',
        );
      }
    }
    for (const q of l.questions) {
      fields(q, ['ask', 'options', 'answer', 'why']);
      requireThat(
        text(q.ask) &&
          text(q.why) &&
          list(q.options) &&
          q.options.length >= 2 &&
          q.options.every(text) &&
          new Set(q.options).size === q.options.length &&
          Number.isInteger(q.answer) &&
          q.answer >= 0 &&
          q.answer < q.options.length,
        'Invalid check in ' + l.id,
      );
    }
  }
  if (c.id === 'pip-academy' && c.lessons.some((l) => l.kind)) {
    for (const l of c.lessons) {
      requireThat(
        ['module', 'project', 'guide'].includes(l.kind) && Array.isArray(l.parts) && text(l.group),
        'Incomplete Pip entry',
      );
      if (l.kind !== 'guide') requireThat(list(l.parts), 'Missing parts');
      for (const req of l.requires || []) requireThat(ids.has(req), 'Missing prerequisite ' + req);
    }
  }
  return c;
}

function read(file) {
  requireThat(lstatSync(file).isFile(), 'Expected a regular file');
  return validate(JSON.parse(readFileSync(file, 'utf8')));
}
export function add(dir, course) {
  validate(course);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, course.id + '.json'), JSON.stringify(course, null, 2) + '\n', {
    flag: 'wx',
    mode: 0o600,
  });
}
export function catalog(dir) {
  const courses = readdirSync(dir)
    .filter((n) => n.endsWith('.json'))
    .sort()
    .map((n) => {
      const c = read(join(dir, n));
      requireThat(n === c.id + '.json', 'Expected file name ' + c.id + '.json');
      return c;
    });
  requireThat(courses.length, 'No courses found');
  return courses;
}
export function render(courses) {
  const page = readFileSync(new URL('../assets/player.html', import.meta.url), 'utf8');
  const data = JSON.stringify(courses.map(validate)).replaceAll('<', '\\u003c');
  const engine = readFileSync(new URL('./academy.mjs', import.meta.url), 'utf8').replace(
    /^export /gm,
    '',
  );
  const goals = readFileSync(new URL('./goals.mjs', import.meta.url), 'utf8');
  const chat = readFileSync(new URL('./chat.mjs', import.meta.url), 'utf8');
  const guided = readFileSync(new URL('./guided.mjs', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('./player.mjs', import.meta.url), 'utf8');
  return page
    .replace('/*ENGINE*/', () => engine)
    .replace('/*PLAYER*/', () => goals + '\n' + chat + '\n' + guided + '\n' + ui)
    .replace('/*CATALOG*/', () => data);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [cmd, dir, file, only, ...extra] = process.argv.slice(2);
  try {
    if (!dir || extra.length) throw new Error('Specify a command and course directory');
    if (cmd === 'add' && file && !only) add(dir, read(file));
    else if (cmd === 'check' && !file)
      console.log(catalog(dir).map((c) => [c.id, c.lessons.length]));
    else if (cmd === 'refresh' && file?.endsWith('.html') && !only) {
      requireThat(
        lstatSync(file).isFile() &&
          readFileSync(file, 'utf8').startsWith('<!doctype html>\n<!-- Discendry preview v1 -->'),
        'Expected a generated Discendry preview',
      );
      const tmp = file + '.' + process.pid + '.tmp';
      writeFileSync(tmp, render(catalog(dir)), { flag: 'wx', mode: 0o600 });
      renameSync(tmp, file);
      console.log('Refreshed', file);
    } else if (cmd === 'build' && file?.endsWith('.html')) {
      const courses = catalog(dir).filter((c) => !only || c.id === only);
      requireThat(courses.length, 'Unknown course');
      writeFileSync(
        file,
        only
          ? render(courses).replace('Discendry preview v1', 'Discendry single export v1')
          : render(courses),
        { flag: 'wx', mode: 0o600 },
      );
      console.log('Built', file, 'with', courses.map((c) => c.id).join(', '));
    } else
      throw new Error(
        'Use add DIR course.json | check DIR | build DIR new.html [course-id] | refresh DIR preview.html',
      );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
