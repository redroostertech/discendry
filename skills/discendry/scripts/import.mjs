import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { add } from './course.mjs';

const staff =
  /(?:^|\/)(?:staff(?:-demo)?|instructor|solutions?|answers?|node_modules|\.git)(?:\/|$)|\.(key|staff|instructor|delivery|slides|solution|answer)\.|(?:^|\/)\.env(?!\.example$)/i;
function checked(root, name) {
  let target = resolve(root);
  if (staff.test(name)) throw Error('Restricted path ' + name);
  for (const part of name.split('/')) {
    if (!part || part === '..' || part === '.' || /[\\\n\r]/.test(part))
      throw Error('Invalid path');
    target = join(target, part);
    if (lstatSync(target).isSymbolicLink()) throw Error('Refusing symlink ' + name);
  }
  return target;
}
const file = (root, name) => readFileSync(checked(root, name), 'utf8');
function jsonFiles(root) {
  return readdirSync(root)
    .filter((n) => n.endsWith('.json'))
    .map((n) => JSON.parse(file(root, n)))
    .sort((a, b) => a.order - b.order);
}
const references = (m) => m.sources.map(({ title, url }) => ({ title, url }));
function section(s) {
  return [
    '## ' + s.heading,
    ...s.body,
    ...(s.list || []).map((x) => '• ' + x),
    s.aside?.text,
    s.code && ['```' + s.code.lang, s.code.content, '```'].join('\n'),
    s.verify?.command && ['```', s.verify.command, '```'].join('\n'),
    s.verify && '**Expected result** ' + s.verify.expect,
  ]
    .filter(Boolean)
    .join('\n\n');
}
function pip(root) {
  const lessons = jsonFiles(root).map((m) => ({
    id: m.id,
    title: m.title,
    goal: m.objectives.join(' • '),
    group: m.track,
    kind: 'module',
    parts: m.sections.map((s) => ({ id: s.id, body: section(s) })),
    body: m.summary,
    practice: m.nextHint || 'Apply the lesson to a decision about your own computer.',
    evidence: 'Explain the trade-off using one of the sources.',
    questions: m.check.questions.map(({ ask, options, answer, why }) => ({
      ask,
      options,
      answer,
      why,
    })),
    sources: references(m),
  }));
  const projects = jsonFiles(join(root, '../projects')).map((m) => {
    const p = m.prerequisites;
    return {
      id: m.id,
      title: m.title,
      goal: m.whatYouBuild,
      group: 'projects',
      kind: m.kind,
      body: [
        m.summary,
        '**Tools** ' + p.tools.join(', '),
        '**Stack** ' + m.stack.join(', '),
        '**Model** ' +
          p.modelKind.join(', ') +
          ' • ' +
          p.minRamGb +
          ' GB RAM • ' +
          m.minutes +
          ' minutes • ' +
          m.difficulty,
      ].join('\n\n'),
      requires: p.lessons,
      parts: m.steps.map((s) => ({ id: s.id, body: section(s) })),
      practice: [
        '## Intent',
        m.agents.intent,
        '## Claude Code',
        m.agents.claudeCode,
        '## Codex',
        m.agents.codex,
      ].join('\n\n'),
      evidence: [
        '## Review',
        ...m.agents.reviewChecklist.map((x) => '• ' + x),
        '## Extensions',
        ...m.extensions.map((x) => '• ' + x),
      ].join('\n\n'),
      questions: [],
      sources: references(m),
    };
  });
  return {
    version: 1,
    id: 'pip-academy',
    title: 'Pip Academy',
    summary: 'Explore local AI, then build tools that run on your own computer.',
    lessons: [...lessons, ...projects],
  };
}

function readStudent(root, name) {
  const raw = file(root, name).replaceAll('\r\n', '\n');
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw Error('Missing front matter ' + name);
  const meta = Object.create(null);
  for (const line of match[1].split('\n')) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (!pair) continue;
    if (pair[1] in meta) throw Error('Repeated field ' + name);
    meta[pair[1]] = pair[2];
  }
  if (meta.audience !== 'student')
    throw Error('Expected Sprint 0 student material or other student assets in ' + name);
  const body = match[2].replace(/<!--[\s\S]*?-->/g, '').trim();
  return { meta, body };
}
function bundle(root, paths, base) {
  const names = paths.filter((x) => x.startsWith(base + '/')).map((x) => x.slice(base.length + 1));
  if (!names.length) return;
  for (const n of names) {
    const src = checked(root, base + '/' + n);
    if (
      !lstatSync(src).isFile() ||
      /^-|[*?\[]/.test(n) ||
      /^audience:\s*(staff|instructor)\b/m.test(readFileSync(src, 'utf8'))
    )
      throw Error('Unsafe attachment ' + n);
  }
  const zip = execFileSync('zip', ['-X', '-q', '-', '-@'], {
    cwd: join(root, base),
    input: names.join('\n') + '\n',
    maxBuffer: 16000000,
    env: { PATH: process.env.PATH },
  });
  return { names, data: zip.toString('base64') };
}
const families = [
  ['student-guide', /^04-student-guides\/[^/]+\/[^/]+\.student-guide\.md$/],
  ['presentation-student', /^05-presentations\/[^/]+\/[^/]+\.student\.md$/],
  ['lab', /^06-labs\/LAB-[^/]+\/README\.md$/],
  ['homework', /^07-homework\/[^/]+\/[^/]+\.homework\.md$/],
  ['assessment', /^08-assessments\/[^/]+\/[^/]+\.assessment\.md$/],
  ['walkthrough', /^08-assessments\/[^/]+\/[^/]+\.walkthrough-questions\.md$/],
  ['worksheet', /^10-worksheets\/[^/]+\/WS-[^/]+\.md$/],
  ['project', /^11-projects\/PROJ-[^/]+\/BRIEF\.md$/],
  [
    'resource',
    /^12-coworking-office-hours\/(HOW_TO_GET_HELP|PEER_CONTRIBUTION_FORM|POD_CHARTER|PULSE_SURVEY|SETUP_HOUR_SIGNUP|SUPPORT_CLOCK|SUPPORT_TICKET_FORM|TEAM_HEALTH_CHECK)\.md$/,
  ],
  ['resource', /^15-accessibility\/(ACCESSIBILITY_STATEMENT|ALTERNATIVE_FORMATS)\.md$/],
  ['resource', /^13-resources\/.+\.md$/],
];
function bootcamp(root, onlyZero) {
  const first = '04-student-guides/sprint-00-orientation/sprint-00.student-guide.md';
  readStudent(root, first);
  const paths = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
  const lessons = [];
  for (const name of paths) {
    const family = families.find(([, pattern]) => pattern.test(name));
    if (!family || staff.test(name)) continue;
    const { meta: m, body } = readStudent(root, name);
    if (m.type !== family[0] && !(family[0] === 'worksheet' && m.type === 'worksheet-page'))
      throw Error('Unexpected type ' + name);
    if (onlyZero && m.sprint !== 'S0') continue;
    const group = m.type === 'resource' ? 'resources' : m.sprint;
    if (!/^(S[0-8]|resources)$/.test(group)) throw Error('Unknown sprint ' + name);
    const track = m.track || { '[web]': 'web', '[mobile]': 'mobile' }[m.tracks] || 'shared';
    const title = body.match(/^#{1,2} (.+)$/m)?.[1] || m.id;
    const id = m.id
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/-$/, '');
    const lesson = {
      id,
      title,
      group,
      track,
      kind: m.type,
      session: m.session || '',
      goal: [
        m.session,
        track,
        m.type.replace('-student', ''),
        m.estimated_minutes && m.estimated_minutes + ' min',
      ]
        .filter(Boolean)
        .join(' · '),
      body,
      practice: 'Follow the student instructions for your track.',
      evidence: 'Demonstrate your result and explain your steps independently.',
      policy:
        m.ai_allowed ||
        'Follow the activity instructions. Ask your instructor before using AI when unspecified.',
      sources: [{ title: name }],
      questions: [],
    };
    if (m.type === 'lab') lesson.bundle = bundle(root, paths, dirname(name) + '/starter');
    if (m.type === 'assessment')
      lesson.bundle = bundle(root, paths, dirname(name) + '/fixtures/' + m.session);
    lessons.push(lesson);
  }
  const rank = (l) =>
    l.kind === 'student-guide'
      ? 0
      : l.session
        ? { ST1: 3.5, ST2: 6.5 }[l.session.split('.')[1]] || Number(l.session.split('.')[1])
        : l.kind === 'project'
          ? 10
          : 8;
  lessons.sort(
    (a, b) =>
      Number(a.group === 'resources') - Number(b.group === 'resources') ||
      a.group.localeCompare(b.group, 'en') ||
      rank(a) - rank(b) ||
      families.findIndex((x) => x[0] === a.kind) - families.findIndex((x) => x[0] === b.kind),
  );
  return {
    version: 1,
    id: onlyZero ? 'codewithmike-s0' : 'codewithmike',
    title: 'CodeWithMike Academy',
    summary: onlyZero
      ? 'Orientation and your first project.'
      : 'From your first commit to a capstone. Choose the Web or Mobile track.',
    lessons,
  };
}
const [kind, root, out, links] = process.argv.slice(2);
if (!['pip', 'sprint0', 'bootcamp'].includes(kind) || !out)
  throw Error('Use pip MODULES_DIR OUTPUT_DIR or bootcamp|sprint0 CURRICULUM_ROOT OUTPUT_DIR');
const course = kind === 'pip' ? pip(root) : bootcamp(root, kind === 'sprint0');
if (links) {
  const map = JSON.parse(readFileSync(links, 'utf8'));
  for (const [id, urls] of Object.entries(map)) {
    const lesson = course.lessons.find((l) => l.id === id);
    if (!lesson || !urls) throw Error('Unknown submission link ' + id);
    lesson.handoff = urls;
  }
}
add(out, course);
