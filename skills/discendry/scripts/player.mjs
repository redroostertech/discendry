const root = document.querySelector('main');
const done = new Set();
const key = (c, l) => 'discendry:v1:' + c.id + ':' + l.id;
function warn() {
  document.querySelector('#storage').classList.add('warning');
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
function showSheet(dialog) {
  dialog.onclose = async () => {
    const effects = dialog.getAnimations?.() || [];
    await Promise.allSettled(effects.map((effect) => effect.finished));
    dialog.remove();
  };
  dialog.showModal();
}
// Leave the panel mounted through dismissal. Reverse an interrupted entrance
// from its current frame, without replaying motion on content updates.
function panelMotion(panel) {
  let motion, resize, entering;
  return (enter, finish = () => {}) => {
    if (!panel.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      motion?.cancel();
      resize?.cancel();
      motion = resize = null;
      finish();
      return;
    }
    if (motion) {
      if (entering !== enter) {
        motion.reverse();
        resize?.reverse();
      }
    } else {
      const dock = panel.classList.contains('chatDock');
      const pinned =
        dock &&
        document.documentElement.dataset.dock === 'open' &&
        !matchMedia('(max-width:900px)').matches;
      const offset = pinned ? 'calc(100% - var(--rail-size))' : '100%';
      const rest = dock ? { transform: 'translateX(0)' } : { clipPath: 'inset(0)' };
      const away = dock
        ? { transform: 'translateX(' + offset + ')' }
        : { clipPath: 'inset(0 0 0 100%)' };
      const timing = {
        duration: enter ? 350 : 280,
        easing: enter ? 'cubic-bezier(.2,.78,.22,1)' : 'cubic-bezier(.38,0,.18,1)',
        direction: 'normal',
        fill: 'both',
      };
      const frames = (closed, opened) => (enter ? [closed, opened] : [opened, closed]);
      motion = panel.animate(frames(away, rest), timing);
      // The page edge and the drawer edge must move on the same timeline.
      if (pinned) {
        resize = document.body.animate(
          frames({ marginRight: 'var(--rail-size)' }, { marginRight: 'var(--dock)' }),
          timing,
        );
      }
    }
    entering = enter;
    motion.onfinish = () => {
      motion.cancel();
      resize?.cancel();
      motion = resize = null;
      finish();
    };
  };
}
function show(title) {
  root.cleanup?.();
  root.cleanup = null;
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
const icons = {
  monogram: 'M4 3H10C16 3 20 6.5 20 12S16 21 10 21H4Z',
  trophy: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H3q0 7 5 7m9-7h4q0 7-5 7m-4 2v5m-4 0h8',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  close: 'M6 6l12 12M6 18L18 6',
  next: 'M9 5l7 7-7 7',
  prev: 'M15 5l-7 7 7 7',
  panel: 'M3 4h18v16H3zM15 4v16M10 9l-3 3 3 3',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  text: 'M3 19L9 5l6 14M5 15h8m4-4h4v8h-4q-4-4 4-4',
  page: 'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h6',
  spark: 'M10 4q1 9 8 9-7 1-8 9-1-8-8-9 7 0 8-9zM19 2v6m-3-3h6',
  check: 'M4 12l5 5 11-11',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  chip: 'M5 5h14v14H5zM9 9h6v6H9zM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3M19 8h3m-3 4h3m-3 4h3',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  code: 'M7 7l-5 5 5 5m10-10 5 5-5 5M14 3l-4 18',
  bot: 'M4 7h16v13H4zM12 7V3H9m0 9v2m6-2v2M1 12v3m22-3v3',
  chart: 'M4 20h16M5 16v-4m7 4V8m7 8V4',
  network: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M8 5l9 5',
  wave: 'M2 11v2m4-7v12m4-15v18m4-14v10m4-12v14m4-9v4',
};
function icon(p, name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(s.namespaceURI, 'path');
  path.setAttribute('d', icons[name]);
  s.append(path);
  p.append(s);
  return s;
}
function tool(p, name, label, act) {
  const b = button(p, null, act, 'tool');
  b.title = label;
  b.setAttribute('aria-label', label);
  icon(b, name);
  return b;
}
const header = document.querySelector('header');
const storage = document.querySelector('#storage');
function topbar(c) {
  header.replaceChildren();
  const logo = button(header, 'Discendry', library, 'logo');
  const mark = jellyIcon(logo, 'monogram', 262, 1.45);
  mark.setAttribute('viewBox', '-1 -1 28 28');
  logo.prepend(mark);
  logo.setAttribute('aria-label', 'Discendry library');
  if (c) el(header, 'span', c.title, 'courseName');
  else el(header, 'span', 'Course library', 'courseName');
  header.append(storage);
  document.body.className = c ? 'studying' : '';
}
function cover(p, c) {
  // Stroke each silhouette as a layered, rounded extrusion under one light.
  const [shape, hue] = [
    [/crypt/i, 'lock', 264],
    [/deploy/i, 'network', 157],
    [/GPU|CPU/i, 'chip', 211],
    [/language model/i, 'wave', 26],
    [/robot/i, 'bot', 185],
    [/sales/i, 'chart', 347],
    [/swift|code/i, 'code', 14],
  ]
    .find(([pattern]) => pattern.test(c.title))
    ?.slice(1) || ['book', 220];
  const art = el(p, 'div', null, 'cover');
  jellyIcon(art, shape, hue);
}
function jellyIcon(art, shape, hue, weight = 1) {
  const s = icon(art, shape);
  const line = s.firstChild;
  s.setAttribute('viewBox', '-5 -5 34 35');
  const layer = (x, y, width, light, alpha) => {
    const path = line.cloneNode();
    path.setAttribute('transform', 'translate(' + x * weight + ' ' + y * weight + ')');
    path.setAttribute('stroke-width', width * weight);
    path.setAttribute('stroke', 'hsla(' + hue + ',94%,' + light + '%,' + alpha + ')');
    s.append(path);
  };
  line.remove();
  for (let i = 18; i >= 0; i--) layer(i * 0.09, i * 0.13, 3.35, 43 + i * 0.8, 0.32);
  for (let i = 0; i < 14; i++) layer(-i * 0.033, -i * 0.05, 3.25 - i * 0.19, 54 + i * 2, 0.25);
  layer(-0.8, -1.05, 0.22, 98, 0.86);
  layer(0.77, 1.1, 0.17, 93, 0.58);
  return s;
}
function library() {
  show('Library');
  topbar();
  studyChat.page();
  studyChat.home(root);
  recallQueue(root);
  const hero = el(root, 'div', null, 'mast');
  const inner = el(hero, 'div', null, 'wrap');
  el(inner, 'h2', 'My learning');
  const filters = el(inner, 'div', null, 'filters');
  const wrap = el(root, 'div', null, 'wrap');
  const row = el(wrap, 'div', null, 'row');
  const label = el(row, 'h2');
  const field = el(row, 'div', null, 'field');
  icon(field, 'search');
  const search = el(field, 'input');
  search.type = 'search';
  search.placeholder = 'Search my courses';
  search.setAttribute('aria-label', search.placeholder);
  const grid = el(wrap, 'div', null, 'grid');
  let filter = 0;
  const tabs = ['All courses', 'In progress', 'Completed'].map((name, j) =>
    button(filters, name, () => {
      filter = j;
      draw();
    }),
  );
  function draw() {
    grid.replaceChildren();
    tabs.forEach((b, j) => b.setAttribute('aria-pressed', j === filter));
    for (const c of courses) {
      const items = visible(c).filter((l) =>
        isPip(c) ? l.kind === 'module' : l.group !== 'resources',
      );
      const count = items.filter((l) => complete(c, l)).length;
      const resume =
        c.format === 'guided' &&
        items.find((l) => !complete(c, l) && l.id === load('discendry:resume:' + c.id));
      if (
        (filter === 1 && ((!count && !resume) || count === items.length)) ||
        (filter === 2 && count !== items.length) ||
        !c.title.toLowerCase().includes(search.value.trim().toLowerCase())
      )
        continue;
      const card = button(
        grid,
        null,
        () => lesson(c, resume || items.find((l) => !complete(c, l)) || items[0]),
        'card',
      );
      cover(card, c);
      el(card, 'h2', c.title);
      el(card, 'p', c.summary);
      if (isPip(c)) el(card, 'span', summary(), 'pill');
      if (isBoot(c)) el(card, 'span', track === 'web' ? 'Web track' : 'Mobile track', 'pill');
      const meter = el(card, 'progress');
      meter.max = items.length;
      meter.value = count;
      meter.setAttribute('aria-label', 'Lessons completed');
      const foot = el(card, 'div', null, 'row');
      el(foot, 'span', count + ' / ' + items.length + ' lessons');
      el(
        foot,
        'strong',
        (count === items.length ? 'Review' : count || resume ? 'Continue' : 'Start course') + ' →',
      );
    }
    const n = grid.children.length;
    label.textContent = n + (n === 1 ? ' course' : ' courses');
    if (!n)
      el(
        grid,
        'p',
        search.value ? 'No courses match this search.' : 'No courses in this view yet.',
      );
  }
  search.oninput = draw;
  draw();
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
  const guided = c.format === 'guided';
  const items = visible(c),
    i = items.indexOf(l),
    isModule = isPip(c) && l.kind === 'module';
  topbar(c);
  studyChat.page(c, l);
  const progress = el(header, 'span', null, 'count');
  icon(progress, 'trophy');
  const counter = el(progress, 'span');
  const layout = el(root, 'div', null, 'layout'),
    nav = el(layout, 'nav'),
    a = el(layout, 'article');
  nav.setAttribute('aria-label', 'Course content');
  const rail = el(nav, 'div', null, 'rail');
  const contents = button(rail, 'Course content', () => switchRail(false));
  const assistant = button(rail, 'Study assistant', () => switchRail(true));
  assistant.prepend(icon(assistant, 'spark'));
  const mobile = window.matchMedia('(max-width: 800px)');
  const toggle = tool(header, 'panel', 'Course content', () =>
    setRail(toggle.getAttribute('aria-expanded') !== 'true'),
  );
  const slideRail = panelMotion(nav);
  function setRail(open, initial = false) {
    toggle.setAttribute('aria-expanded', open);
    if (initial) return displayRail(open);
    if (open) displayRail(true);
    slideRail(open, () => displayRail(open));
  }
  function displayRail(open) {
    nav.hidden = !open;
    layout.classList.toggle('wide', !open);
    toggle.setAttribute('aria-expanded', open);
    if (open && mobile.matches) nav.scrollIntoView();
  }
  tool(rail, 'close', 'Hide panel', () => {
    setRail(false);
    toggle.focus();
  });
  setRail(!mobile.matches, true);
  const outline = el(nav, 'div', null, 'outlinePanel');
  const helper = el(nav, 'div', null, 'helper');
  function switchRail(chat) {
    contents.setAttribute('aria-pressed', !chat);
    assistant.setAttribute('aria-pressed', chat);
    outline.hidden = chat;
    helper.hidden = !chat;
  }
  switchRail(false);
  el(helper, 'h3', 'Ask about this lesson');
  el(
    helper,
    'p',
    'Prepare a question here, then paste the prompt into your preferred AI tool. Nothing is sent automatically.',
  );
  function editor(parent, id, label) {
    const k = key(c, l) + ':' + id;
    const box = el(parent, 'textarea');
    box.placeholder = label;
    box.setAttribute('aria-label', label);
    box.value = load(k) || '';
    const feedback = el(parent, 'small', 'Saved locally in this browser when available.');
    box.oninput = () => {
      save(k, box.value);
      feedback.textContent =
        load(k) === box.value
          ? 'Saved in this browser'
          : 'Unable to save. Copy your text before leaving.';
    };
    return box;
  }
  const question = editor(helper, 'question', 'What would you like to explore?');
  button(
    helper,
    'Open study chat',
    () => {
      setRail(false);
      studyChat.ask(c, l, question.value);
    },
    'primary',
  );
  const result = el(helper, 'textarea');
  result.hidden = true;
  result.readOnly = true;
  result.setAttribute('aria-label', 'Tutor prompt');
  button(
    helper,
    'Prepare prompt',
    () => {
      result.value = [
        'Tutor me on ' + c.title + ' — ' + l.title,
        l.goal,
        l.body.slice(0, 3000),
        question.value.trim() || 'Give me a worked example.',
        'End with a question that brings me back to this lesson.',
      ].join('\n\n');
      result.hidden = false;
      result.focus();
      result.select();
    },
    'primary',
  );
  button(outline, '← All courses', library, 'back');
  const groups = [...new Set(items.map((x) => x.group))];
  if (groups.length > 1)
    select(
      outline,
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
  const search = el(outline, 'input');
  search.placeholder = 'Search all lesson titles';
  search.setAttribute('aria-label', search.placeholder);
  const list = el(outline, 'div', null, 'list');
  function menu() {
    counter.textContent =
      items.filter((v) => complete(c, v)).length + ' / ' + items.length + ' complete';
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
      const box = el(b, 'span', null, 'box');
      if (complete(c, v)) {
        icon(box, 'check');
        b.setAttribute('aria-label', v.title + ' · Completed');
      }
      const description = el(b, 'span');
      el(description, 'span', items.indexOf(v) + 1 + '. ' + v.title);
      const meta = el(description, 'small');
      icon(meta, 'page');
      el(
        meta,
        'span',
        c.format === 'guided'
          ? segments(v.body).length +
              segments(v.practice).length +
              2 +
              ' steps · ' +
              v.questions.length +
              ' checks'
          : v.kind
            ? (v.session || v.group || 'Lesson') + ' · ' + v.kind.replace('-student', '')
            : 'Reading · ' + Math.max(1, Math.ceil(v.body.split(/\s+/).length / 210)) + ' min',
      );
      if (v === l) b.setAttribute('aria-current', 'step');
    });
    if (!q)
      list.scrollTop = Math.max(
        0,
        (list.querySelector('[aria-current]')?.offsetTop || 0) - list.clientHeight / 2,
      );
  }
  search.oninput = menu;
  menu();
  const stage = el(a, 'div', null, 'stage');
  const slide = el(stage, 'div', null, 'slide');
  slide.tabIndex = 0;
  slide.setAttribute('role', 'region');
  slide.setAttribute('aria-label', 'Lesson reading');
  const paper = el(slide, 'div', null, 'paper');
  const status = el(
    paper,
    'div',
    isPip(c) ? summary() : 'Lesson ' + (i + 1) + ' of ' + items.length,
    'pill',
  );
  status.setAttribute('role', 'status');
  el(paper, 'h1', l.title);
  if (!guided) reading(paper, isBoot(c) ? l.body.replace(/^#{1,2} .+\n/, '') : l.body);
  if (!guided && i > 0)
    tool(stage, 'prev', 'Previous lesson', () => lesson(c, items[i - 1])).classList.add('prev');
  if (!guided && i < items.length - 1)
    tool(stage, 'next', 'Next lesson', () => lesson(c, items[i + 1])).classList.add('next');
  function updateOverflow() {
    slide.classList.toggle('more', slide.scrollHeight - slide.scrollTop - slide.clientHeight > 4);
  }
  slide.onscroll = updateOverflow;
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(slide);
    observer.observe(paper);
    root.cleanup = () => observer.disconnect();
  }
  const bar = el(stage, 'div', null, 'bar');
  const line = el(bar, 'progress');
  line.max = items.length;
  line.value = i + 1;
  line.setAttribute('aria-label', 'Lesson position');
  icon(bar, 'book');
  el(bar, 'span', i + 1 + ' / ' + items.length);
  const font = tool(bar, 'text', 'Larger text', () => {
    font.setAttribute('aria-pressed', paper.classList.toggle('large'));
  });
  const expand = tool(bar, 'expand', 'Expand reading', () => {
    expand.setAttribute('aria-pressed', stage.classList.toggle('expanded'));
  });
  const tabs = el(a, 'div', null, 'tabs');
  const body = el(a, 'div', null, 'body');
  if (guided) {
    line.hidden = true;
    const info = bar.querySelector('span');
    info.textContent = '';
    button(info, 'Lesson reference', () => {
      const dialog = el(document.body, 'dialog', null, 'goalSheet');
      dialog.setAttribute('aria-label', 'Lesson reference');
      const heading = el(dialog, 'div', null, 'row');
      el(heading, 'h2', 'Lesson reference');
      tool(heading, 'close', 'Close reference', () => dialog.close());
      const content = el(dialog, 'div', null, 'goalBody');
      el(content, 'h3', l.title);
      el(content, 'p', l.goal);
      for (const [title, text] of [
        ['Learn', l.body],
        ['Practice', l.practice],
      ]) {
        const details = el(content, 'details');
        details.open = title === 'Practice';
        el(details, 'summary', title);
        reading(details, text);
      }
      showSheet(dialog);
    });
  }
  const guide = guided
    ? guideLesson({ c, l, a, stage, paper, slide, status, tabs, body, editor, items, i })
    : null;
  const overview = guide?.check || el(body, 'div');
  if (!guided) el(overview, 'h2', l.goal, 'goal');
  if (isBoot(c)) bootTools(overview, c, l);
  if (isPip(c)) pipTools(overview, l);
  const notes = guided ? null : el(body, 'div');
  if (!guided) {
    el(notes, 'h2', 'Lesson notes');
    editor(notes, 'notes', 'Write a note for this lesson…');
  }
  function tab(name, panel) {
    const btn = button(tabs, name, () => {
      for (const child of body.children) child.hidden = child !== panel;
      for (const child of tabs.children) child.setAttribute('aria-pressed', child === btn);
      if (tabs.getBoundingClientRect().bottom > innerHeight - 120) tabs.scrollIntoView();
    });
    return btn;
  }
  const all = !guided && tab('Overview', overview);
  if (!guided) {
    all.setAttribute('aria-pressed', 'true');
    notes.hidden = true;
    tab('Notes', notes);
  }
  function jump(name, target) {
    button(tabs, name, () => {
      all.click();
      target.scrollIntoView({ block: 'start' });
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  }
  if (l.requires?.length) {
    el(overview, 'small', 'Recommended first');
    for (const id of l.requires) {
      const prereq = items.find((v) => v.id === id);
      button(overview, prereq.title, () => lesson(c, prereq), 'outline');
    }
  }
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
    reading(overview, part.body);
    const tick = button(overview, '', () => update(part), 'outline');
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
  if (!guided && !isBoot(c)) {
    const task = el(overview, 'section');
    jump('Practice', task);
    el(task, 'h2', 'Practice');
    reading(task, l.practice);
    el(task, 'strong', 'Show what you learned');
    reading(task, l.evidence);
  }
  if (isBoot(c) && ['project', 'assessment', 'walkthrough'].includes(l.kind))
    submission(overview, c, l);
  const sourcePanel = guide?.sources || overview;
  const sources = el(sourcePanel, 'h2', 'Sources');
  for (const s of l.sources) {
    const p = el(sourcePanel, 'p');
    if (s.url) {
      const link = el(p, 'a', s.title);
      link.href = s.url;
      link.rel = 'noreferrer';
      link.target = '_blank';
    } else p.textContent = s.title;
  }
  if (!guided && l.questions.length) jump('Knowledge check', el(overview, 'h2', 'Knowledge check'));
  if (!guided) jump('Resources', sources);
  const checks = l.questions.map((q, j) => {
    const group = el(overview, 'fieldset');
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
  const msg = el(overview, 'p');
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
  if (checks.length) button(overview, 'Check answers', grade, 'outline');
  button(
    overview,
    complete(c, l)
      ? 'Already complete • Continue →'
      : l.kind === 'project' && isPip(c)
        ? 'I built it →'
        : 'Mark complete & continue →',
    () => {
      if (isPip(c)) update(null);
      else {
        if (!complete(c, l) && checks.length && !grade()) return;
        if (guided) {
          save(key(c, l) + ':position', 0);
          const reviewKey = key(c, l) + ':review';
          if (l.recall && !load(reviewKey)) save(reviewKey, { due: Date.now() + 2 * 86400000 });
        }
        mark(c, l);
      }
      if (i + 1 < items.length) lesson(c, items[i + 1]);
      else library();
    },
    'primary',
  );
  el(overview, 'small', 'Self-reported progress');
}
const studyChat = createStudyChat();
library();
