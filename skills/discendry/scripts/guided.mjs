// A fenced program is one unit even when it contains blank lines or headings.
function segments(text) {
  const pages = [];
  let lines = [],
    fenced = false;
  function flush() {
    const page = lines.join('\n').trim();
    if (page) pages.push(page);
    lines = [];
  }
  for (const line of text.split('\n')) {
    if (!fenced && /^## /.test(line)) flush();
    if (line.startsWith('```')) fenced = !fenced;
    lines.push(line);
  }
  flush();
  return pages;
}

function recallQueue(parent) {
  const due = [];
  for (const c of courses.filter((c) => c.format === 'guided')) {
    for (const l of c.lessons) {
      const k = key(c, l) + ':review';
      const record = load(k);
      if (record?.due <= Date.now()) due.push({ c, l, k, record });
    }
  }
  if (!due.length) return;
  const box = el(parent, 'div', null, 'wrap recalls');
  function paint() {
    box.replaceChildren();
    if (!due.length) return;
    const { c, l, k, record } = due[0];
    const prompt = el(box, 'details');
    el(prompt, 'summary', 'Review from memory (' + due.length + ') · ' + c.title + ' — ' + l.title);
    if (l.recall) reading(prompt, l.recall);
    else {
      el(prompt, 'p', l.goal);
      el(prompt, 'p', 'Use a different input. Explain your approach aloud before looking back.');
    }
    const reveal = el(prompt, 'details');
    el(reveal, 'summary', 'Compare with the criteria');
    reading(reveal, l.evidence);
    const previous = load(key(c, l) + ':reflection');
    if (previous) el(reveal, 'p', 'Last time you wrote “' + previous + '”');
    for (const [label, days] of [
      ['Try again tomorrow', 1],
      ['With a hint · 3 days', 3],
      ['Independent · 14 days', 14],
    ]) {
      button(
        reveal,
        label,
        () => {
          save(k, {
            rating: days === 1 ? 'Try again' : days === 3 ? 'With help' : 'Independent',
            due: Date.now() + days * 86400000,
          });
          due.shift();
          paint();
        },
        'outline',
      );
    }
    button(prompt, 'Reopen lesson', () => lesson(c, l), 'outline');
  }
  due.sort((a, b) => a.record.due - b.record.due);
  paint();
}

function guideLesson({ c, l, a, stage, paper, slide, status, tabs, body, editor, items, i }) {
  const base = key(c, l);
  const saved = load(base + ':position');
  const plan = [];
  const groups = new Map();
  const sections = el(paper, 'div', null, 'stepText');
  const controls = el(a, 'div', null, 'stepControls');
  const back = button(controls, '← Back', () => go(index - 1));
  const label = el(controls, 'span');
  const next = el(controls, 'button');
  const progress = el(controls, 'progress');
  progress.setAttribute('aria-label', 'Lesson steps');
  function add(group, content, host = sections) {
    if (!groups.has(group)) {
      const first = plan.length;
      groups.set(
        group,
        button(tabs, group, () => go(first)),
      );
    }
    plan.push({ group, content, host });
  }
  for (const chunk of segments(l.body)) add('Learn', chunk);
  for (const chunk of segments(l.practice)) add('Practice', chunk);
  const evidence = el(body, 'div');
  add('Evidence', null, evidence);
  el(evidence, 'h2', 'Compare your result');
  reading(evidence, l.evidence);
  const prior = el(evidence, 'blockquote');
  editor(
    evidence,
    'reflection',
    'What changed your mind? Record a result and what you would try next.',
  );
  el(evidence, 'h3', 'How did you do?');
  const assessment = el(evidence, 'div', null, 'controls');
  const reminder = el(evidence, 'small');
  reminder.setAttribute('role', 'status');
  function refresh() {
    const record = load(base + ':review');
    for (const b of assessment.children)
      b.setAttribute('aria-pressed', b.textContent === record?.rating);
    reminder.textContent = record
      ? 'Review in your library on ' + new Date(record.due).toLocaleDateString() + '.'
      : 'Choose a rating to schedule a review in your library.';
  }
  for (const [rating, days] of [
    ['Try again', 1],
    ['With help', 2],
    ['Independent', 2],
  ]) {
    button(
      assessment,
      rating,
      () => {
        save(base + ':review', { rating, due: Date.now() + days * 86400000 });
        refresh();
      },
      'outline',
    );
  }
  refresh();
  if (l.recall) {
    const preview = el(evidence, 'details');
    el(preview, 'summary', 'Preview the follow-up exercise');
    reading(preview, l.recall);
  }
  const check = el(body, 'div');
  add('Knowledge check', null, check);
  const notes = el(body, 'div');
  el(notes, 'h2', 'Lesson notes');
  editor(notes, 'notes', 'Write a note for this lesson…');
  const sources = el(body, 'div');
  for (const [name, node] of [
    ['Notes', notes],
    ['Sources', sources],
  ]) {
    groups.set(
      name,
      button(tabs, name, () => show({ group: name, host: node })),
    );
  }
  const prediction = el(paper, 'div', null, 'prediction');
  editor(prediction, 'prediction', 'Before you continue, what do you expect and why?');
  let index = 0;
  function show({ group, host, content }, focus = true) {
    for (const [name, b] of groups) b.setAttribute('aria-pressed', name === group);
    const active = groups.get(group);
    tabs.scrollLeft =
      active.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
    const text = host === sections;
    for (const panel of body.children) panel.hidden = panel !== host;
    body.hidden = text;
    slide.hidden = !text;
    stage.classList.toggle('compact', !text);
    controls.hidden = host === check;
    if (host === check) {
      const due = load(base + ':review')?.due;
      notice.textContent = due
        ? 'Review scheduled for ' + new Date(due).toLocaleDateString() + '.'
        : l.recall
          ? 'Complete this lesson to schedule a new problem in two days.'
          : '';
    }
    prediction.hidden = !text || index !== 0;
    if (host === evidence) {
      const guess = load(base + ':prediction');
      prior.hidden = !guess;
      prior.textContent = guess ? 'Your prediction · ' + guess : '';
    }
    if (text) {
      sections.replaceChildren();
      reading(sections, content);
      slide.scrollTop = 0;
    }
    const side = host === notes || host === sources;
    status.textContent = 'Lesson ' + (i + 1) + ' of ' + items.length + ' · ' + group;
    back.disabled = side || !index;
    next.textContent = side
      ? 'Return to step →'
      : (plan[index + 1]?.group === group ? 'Next' : plan[index + 1]?.group || 'Finish') + ' →';
    next.onclick = () => go(side ? index : index + 1);
    progress.max = plan.length;
    progress.value = index + 1;
    label.textContent = 'Step ' + (index + 1) + ' of ' + plan.length;
    if (focus) {
      const target = text ? slide : host;
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      a.scrollIntoView({ block: 'start' });
    }
  }
  function go(step, focus = true) {
    if (!plan[step]) return;
    index = step;
    save(base + ':position', step);
    if (!complete(c, l)) save('discendry:resume:' + c.id, l.id);
    show(plan[step], focus);
  }
  el(check, 'h2', l.questions.length ? 'Knowledge check' : 'Finish practice');
  el(check, 'p', l.goal);
  const notice = el(check, 'p');

  el(
    check,
    'small',
    l.questions.length
      ? 'Quiz results track understanding. Use Evidence to record what you can do independently.'
      : 'Use Evidence to record what you can do independently.',
  );
  a.insertBefore(tabs, stage);

  stage.classList.add('guided');
  a.classList.add('guidedLesson');
  go(Number.isInteger(saved) && plan[saved] ? saved : 0, false);
  return { check, sources };
}
