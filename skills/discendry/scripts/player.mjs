const root = document.querySelector('main');
const done = new Set();
const key = (c, l) => 'discendry:v1:' + c.id + ':' + l.id;
function warn() {
  document.querySelector('#storage').textContent = 'Session only • storage unavailable';
}
try {
  for (const c of courses)
    for (const l of c.lessons) {
      const k = key(c, l);
      if (localStorage.getItem(k) === '1') done.add(k);
    }
} catch {
  warn();
}
function el(parent, tag, value, cls) {
  const n = document.createElement(tag);
  if (value != null) n.textContent = value;
  if (cls) n.className = cls;
  parent.append(n);
  return n;
}
function button(parent, name, act, cls) {
  const b = el(parent, 'button', name, cls);
  b.onclick = act;
  return b;
}
function show(title) {
  root.replaceChildren();
  document.title = title + ' • Discendry';
  window.scrollTo(0, 0);
  root.focus({ preventScroll: true, focusVisible: false });
}
function inline(parent, line) {
  for (const part of line.split(/(\[[^\]]+\]\(https:\/\/[^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g)) {
    if (part.startsWith('**') && part.endsWith('**')) el(parent, 'strong', part.slice(2, -2));
    else if (part.startsWith('`') && part.endsWith('`')) el(parent, 'code', part.slice(1, -1));
    else if (part.startsWith('[') && part.includes('](https://') && part.endsWith(')')) {
      const split = part.indexOf('](');
      const link = el(parent, 'a', part.slice(1, split));
      link.href = part.slice(split + 2, -1);
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
    } else parent.append(part);
  }
}
function reading(a, body) {
  let pre = null,
    table = null;
  for (const line of body.split('\n')) {
    if (line.startsWith('```')) {
      pre = pre ? null : el(a, 'pre');
      continue;
    }
    if (pre) {
      pre.append(line + '\n');
      continue;
    }
    if (line.startsWith('|') && line.trimEnd().endsWith('|')) {
      if (/^\|[\s|:-]+$/.test(line)) continue;
      const tag = table ? 'td' : 'th';
      if (!table) table = el(el(a, 'div', null, 'table'), 'table');
      const row = el(table, 'tr');
      for (const cell of line.trim().slice(1, -1).split('|')) inline(el(row, tag), cell.trim());
      continue;
    }
    table = null;
    if (!line.trim()) continue;
    const heading = line.match(/^#{1,5} (.+)$/);
    inline(el(a, heading ? 'h2' : 'p'), heading ? heading[1] : line.replace(/^- /, '• '));
  }
}

const isPip = (c) => c.id === 'pip-academy' && c.lessons[0].kind === 'module';
const isBoot = (c) => ['codewithmike', 'codewithmike-s0'].includes(c.id) && c.lessons[0].group;
function load(k) {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
}
function save(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    warn();
  }
}
let track = load('discendry:track') === 'mobile' ? 'mobile' : 'web';
let monday = load('discendry:monday') || '';
try {
  deadline({ group: 'S0', kind: 'project' }, monday);
} catch {
  monday = '';
}
function mark(c, l) {
  done.add(key(c, l));
  save(key(c, l), 1);
}
const pip = courses.find(isPip);
const progressKey = 'discendry:pip:v1';
let record, score;
function merge(...incoming) {
  record = pipProgress(pip.lessons, record, load(progressKey), ...incoming);
  score = pipScore(pip.lessons, record);
  save(progressKey, record);
}
if (pip) {
  const legacy = { modules: {} };
  for (const l of pip.lessons)
    if (l.kind === 'module' && done.has(key(pip, l)))
      legacy.modules[l.id] = { sections: l.parts.map((p) => p.id), checkPassed: true };
  merge(legacy, load('pip.academy.progress.v1'), load('pip.academy.projects.v1'));
}
for (const c of courses.filter(isBoot))
  for (const l of c.lessons) {
    if (l.group === 'S0' && load('discendry:v1:codewithmike-s0:' + l.id) === 1) mark(c, l);
  }
const visible = (c) =>
  c.lessons.filter((l) => !isBoot(c) || l.track === 'shared' || l.track === track);
const complete = (c, l) => (isPip(c) ? score.complete.has(l.id) : done.has(key(c, l)));
function summary() {
  return score.points + ' points · ' + score.level + ' · ' + score.finished + ' projects built';
}
function library() {
  show('Library');
  el(root, 'small', 'Course library');
  el(root, 'h1', 'What will you learn?');
  const grid = el(root, 'div', null, 'grid');
  for (const c of courses) {
    const items = visible(c).filter((l) =>
      isPip(c) ? l.kind === 'module' : l.group !== 'resources',
    );
    const count = items.filter((l) => complete(c, l)).length;
    const card = button(
      grid,
      null,
      () => lesson(c, items.find((l) => !complete(c, l)) || items[0]),
      'card',
    );
    el(card, 'small', count + ' / ' + items.length + ' lessons complete');
    el(card, 'h2', c.title);
    el(card, 'p', c.summary);
    if (isPip(c)) el(card, 'span', summary(), 'pill');
    if (isBoot(c)) el(card, 'span', track === 'web' ? 'Web track' : 'Mobile track', 'pill');
    const meter = el(card, 'progress');
    meter.max = items.length;
    meter.value = count;
    meter.setAttribute('aria-label', 'Lessons completed');
    el(
      card,
      'strong',
      (count === items.length ? 'Review' : count ? 'Continue' : 'Start course') + ' →',
    );
  }
}
function download(name, payload, type = 'application/json') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([payload], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function select(parent, name, choices, current, change) {
  const box = el(parent, 'select');
  box.setAttribute('aria-label', name);
  for (const [value, label] of choices) {
    el(box, 'option', label).value = value;
  }
  box.value = current;
  box.onchange = () => change(box.value);
  return box;
}
function pipTools(parent, l) {
  const bar = el(parent, 'details');
  el(bar, 'summary', 'Pip progress & account');
  el(
    bar,
    'p',
    'Only lesson and project progress is included. Merge a saved file, or sync on the signed-in Pip site.',
  );
  const msg = el(bar, 'p');
  msg.setAttribute('role', 'status');
  button(
    bar,
    'Save progress file',
    () => download('pip-progress.json', JSON.stringify(record)),
    'outline',
  );
  const label = el(bar, 'label', 'Merge progress file ');
  const input = el(label, 'input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = async () => {
    try {
      const data = JSON.parse(await input.files[0].text());
      if (data?.v !== 1 || !(data.modules || data.projects)) throw Error();
      merge(data);
      lesson(pip, l);
    } catch {
      msg.textContent = 'Choose a Pip v1 progress file.';
    }
  };
  if (['http:', 'https:'].includes(location.protocol)) {
    const sync = button(
      bar,
      'Sync with signed-in Pip account',
      async () => {
        sync.disabled = true;
        msg.textContent = 'Syncing…';
        try {
          const merged = await syncPip(pip.lessons, record, async (path, progress) => {
            const r = await fetch(path, {
              method: 'POST',
              credentials: 'same-origin',
              redirect: 'error',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ progress }),
              signal: AbortSignal.timeout(12000),
            });
            if (!r.ok) throw Error('Pip returned ' + r.status);
            return r.json();
          });
          merge(merged);
          lesson(pip, l);
          el(document.querySelector('article'), 'p', 'Account synced.', 'pill').scrollIntoView();
        } catch {
          msg.textContent =
            'Sync incomplete. Check your Pip sign-in and connection. Local progress is safe.';
        } finally {
          sync.disabled = false;
        }
      },
      'outline',
    );
  } else el(bar, 'p', 'Account sync requires the Pip website. This local file works offline.');
}
function bootTools(a, c, l) {
  const bar = el(a, 'div', null, 'controls');
  select(
    bar,
    'Track',
    [
      ['web', 'Web track'],
      ['mobile', 'Mobile track'],
    ],
    track,
    (value) => {
      track = value;
      save('discendry:track', track);
      const items = visible(c);
      lesson(
        c,
        items.includes(l)
          ? l
          : items.find((x) => x.session === l.session && x.kind === l.kind) || items[0],
      );
    },
  );
  const label = el(bar, 'label', 'First Monday ');
  const input = el(label, 'input');
  input.type = 'date';
  input.value = monday;
  input.oninput = () => input.setCustomValidity('');
  input.onchange = () => {
    try {
      deadline({ group: 'S0', kind: 'project' }, input.value);
      monday = input.value;
      save('discendry:monday', monday);
      lesson(c, l);
    } catch {
      input.setCustomValidity('Choose the Monday of orientation week.');
      input.reportValidity();
    }
  };
  const due = deadline(l, monday);
  if (due) {
    el(
      a,
      'div',
      'Standard deadline · ' +
        due.relative +
        (due.utc
          ? ' • ' +
            new Date(due.utc).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'long' })
          : ' • Set the first Monday for local time.'),
      'notice',
    );
    el(a, 'small', 'Instructor changes and accommodations take priority');
  }
  el(a, 'p', 'AI use · ' + l.policy, 'pill');
  if (l.bundle) {
    const pack = el(a, 'details');
    el(pack, 'summary', 'Included files (' + l.bundle.names.length + ')');
    for (const n of l.bundle.names) el(pack, 'div', n);
    button(
      a,
      'Download ' + (l.kind === 'assessment' ? 'exercise files' : 'starter files') + ' (.zip)',
      () => {
        download(
          l.id + '.zip',
          Uint8Array.from(atob(l.bundle.data), (x) => x.charCodeAt(0)),
          'application/zip',
        );
      },
      'primary',
    );
  }
}
function submission(a, c, l) {
  const panel = el(a, 'section');
  el(panel, 'h2', 'Prepare your submission');
  el(
    panel,
    'p',
    'Include your work or a link to your artifact, your explanation and any required AI log. Keep personal information and credentials out.',
  );
  const url = l.handoff?.[track];
  if (url) {
    const link = el(panel, 'a', 'Open student submission page at ' + new URL(url).hostname + ' ↗');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  } else
    el(
      panel,
      'p',
      'Find your submission destination in the activity instructions or your track channel.',
    );
  const label = el(panel, 'label', 'Your response');
  const area = el(label, 'textarea');
  area.rows = 6;
  area.maxLength = 50000;
  const msg = el(panel, 'p');
  msg.setAttribute('role', 'status');
  button(
    panel,
    'Download submission',
    () => {
      if (!area.value.trim()) {
        msg.textContent = 'Enter a response first.';
        area.focus();
        return;
      }
      const result = {
        version: 1,
        course: c.id,
        activity: l.id,
        track,
        response: area.value.trim(),
        preparedAt: new Date().toISOString(),
      };
      download(l.id + '-' + track + '.json', JSON.stringify(result, null, 2));
      msg.textContent =
        'Prepared locally. Use the form or repository specified in your activity to hand in your work.';
    },
    'primary',
  );
  el(
    panel,
    'p',
    'This file is a draft. Download before leaving. Your instructor’s submission instructions still apply.',
    'pill',
  );
}
function lesson(c, l) {
  show(l.title);
  const items = visible(c),
    i = items.indexOf(l),
    isModule = isPip(c) && l.kind === 'module';
  const layout = el(root, 'div', null, 'layout'),
    nav = el(layout, 'nav'),
    a = el(layout, 'article');
  button(nav, '← All courses', library);
  el(nav, 'h3', c.title);
  const groups = [...new Set(items.map((x) => x.group))];
  if (groups.length > 1)
    select(
      nav,
      'Course section',
      groups.map((g) => [
        g,
        /^S\d$/.test(g) ? 'Sprint ' + g.slice(1) : g[0].toUpperCase() + g.slice(1),
      ]),
      l.group,
      (g) =>
        lesson(
          c,
          items.find((x) => x.group === g),
        ),
    );
  const search = el(nav, 'input');
  search.placeholder = 'Search all lesson titles';
  search.setAttribute('aria-label', search.placeholder);
  const list = el(nav, 'div');
  function menu() {
    list.replaceChildren();
    const q = search.value.toLowerCase().trim();
    const matches = items.filter((v) =>
      q
        ? (v.id + ' ' + v.title + ' ' + (v.kind || '')).toLowerCase().includes(q)
        : v.group === l.group,
    );
    if (!matches.length) el(list, 'p', 'No matching lesson');
    matches.forEach((v) => {
      const b = button(list, null, () => lesson(c, v));
      if (v.kind) el(b, 'small', (v.session || v.group) + ' · ' + v.kind.replace('-student', ''));
      el(b, 'span', (complete(c, v) ? '✓ ' : '') + v.title);
      if (v === l) b.setAttribute('aria-current', 'step');
    });
    if (!q)
      nav.scrollTop = Math.max(
        0,
        (list.querySelector('[aria-current]')?.offsetTop || 0) - nav.clientHeight / 2,
      );
  }
  search.oninput = menu;
  menu();
  if (isBoot(c)) bootTools(a, c, l);
  if (isPip(c)) pipTools(a, l);
  const status = el(
    a,
    'div',
    isPip(c) ? summary() : 'Lesson ' + (i + 1) + ' of ' + items.length,
    'pill',
  );
  status.setAttribute('role', 'status');
  el(a, 'h1', l.title);
  el(a, 'p', l.goal, 'goal');
  if (l.requires?.length) {
    el(a, 'small', 'Recommended first');
    for (const id of l.requires) {
      const prereq = items.find((v) => v.id === id);
      button(a, prereq.title, () => lesson(c, prereq), 'outline');
    }
  }
  reading(a, isBoot(c) ? l.body.replace(/^#{1,2} .+\n/, '') : l.body);
  const ticks = [];
  function redraw() {
    status.textContent = summary();
    for (const tick of ticks) tick();
    menu();
  }
  function update(part, passed = false) {
    const ids = part ? [part.id] : l.parts.map((x) => x.id);
    merge(
      isModule
        ? { modules: { [l.id]: { sections: ids, checkPassed: passed } } }
        : { projects: { [l.id]: { steps: part ? ids : [], built: !part } } },
    );
    redraw();
  }
  for (const part of l.parts || []) {
    reading(a, part.body);
    const tick = button(a, '', () => update(part), 'outline');
    ticks.push(() => {
      tick.disabled = !!(
        isModule ? record.modules[l.id]?.sections : record.projects[l.id]?.steps
      )?.includes(part.id);
      tick.textContent = tick.disabled
        ? '✓ ' + (isModule ? 'Read' : 'Step done')
        : isModule
          ? 'Mark section read'
          : 'Complete step';
    });
  }
  ticks.forEach((fn) => fn());
  if (!isBoot(c)) {
    const task = el(a, 'section');
    el(task, 'small', 'Practice');
    reading(task, l.practice);
    el(task, 'strong', 'Show what you learned');
    reading(task, l.evidence);
  }
  if (isBoot(c) && ['project', 'assessment', 'walkthrough'].includes(l.kind)) submission(a, c, l);
  el(a, 'h2', 'Sources');
  for (const s of l.sources) {
    const p = el(a, 'p');
    if (s.url) {
      const link = el(p, 'a', s.title);
      link.href = s.url;
      link.rel = 'noreferrer';
      link.target = '_blank';
    } else p.textContent = s.title;
  }
  const checks = l.questions.map((q, j) => {
    const group = el(a, 'fieldset');
    el(group, 'legend', q.ask);
    q.options.forEach((o, k) => {
      const label = el(group, 'label'),
        input = el(label, 'input');
      input.type = 'radio';
      input.name = 'q' + j;
      input.value = k;
      label.append(' ' + o);
    });
    const note = el(group, 'div');
    note.setAttribute('aria-live', 'polite');
    return () => {
      const chosen = group.querySelector(':checked'),
        ok = chosen && Number(chosen.value) === q.answer;
      note.textContent = !chosen ? 'Choose an answer.' : (ok ? 'Correct. ' : 'Try again. ') + q.why;
      return ok;
    };
  });
  const msg = el(a, 'p');
  msg.setAttribute('role', 'status');
  function grade() {
    const results = checks.map((fn) => fn()),
      passed = results.every(Boolean);
    if (isModule && results.some((x) => x !== null)) update(null, passed);
    msg.textContent =
      (passed ? 'All correct.' : 'Review the questions above before continuing.') +
      (isModule ? ' ' + summary() : '');
    return passed;
  }
  if (checks.length) button(a, 'Check answers', grade, 'outline');
  button(
    a,
    complete(c, l)
      ? 'Already complete • Continue →'
      : l.kind === 'project' && isPip(c)
        ? 'I built it →'
        : 'Mark complete & continue →',
    () => {
      if (isPip(c)) update(null);
      else {
        if (!complete(c, l) && checks.length && !grade()) return;
        mark(c, l);
      }
      if (i + 1 < items.length) lesson(c, items[i + 1]);
      else library();
    },
    'primary',
  );
  el(a, 'small', 'Self-reported progress');
}
library();
