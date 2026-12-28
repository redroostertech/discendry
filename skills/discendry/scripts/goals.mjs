// Goals live outside the course catalog. Never include learner edits in exports.
function createGoals(namespace, onChange) {
  const storageKey = namespace + ':goals';
  const seed = document.querySelector('meta[name="study-goals"]')?.content;
  const initial = seed ? JSON.parse(decodeURIComponent(seed)) : { mission: '', items: [] };
  const course = (id) => courses.find((c) => c.id === id);
  let goals = load(storageKey) || initial;
  function enabled() {
    return goals.items.filter(([id, text]) => course(id) && text && !goals.paused?.includes(id));
  }
  function contextFor(id) {
    return [
      goals.mission,
      ...enabled()
        .filter(([key]) => !id || key === id)
        .map(([key, text]) => course(key).title + ' — ' + text),
    ]
      .filter(Boolean)
      .join('\n');
  }
  function rank() {
    const lists = enabled().map(([id]) => {
      const c = course(id);
      return visible(c)
        .filter((l) => !complete(c, l))
        .map((l) => ({ c, l }));
    });
    const hits = [];
    for (let i = 0; lists.some((list) => list.length > i); i++)
      for (const list of lists) if (list[i]) hits.push(list[i]);
    return hits;
  }
  function edit() {
    const dialog = el(document.body, 'dialog', null, 'goalSheet');
    dialog.setAttribute('aria-labelledby', 'goalHeading');
    const head = el(dialog, 'div', null, 'row');
    el(head, 'h2', 'My goals').id = 'goalHeading';
    tool(head, 'close', 'Close goals', () => dialog.close());
    const body = el(dialog, 'div', null, 'goalBody');
    const mission = el(body, 'label', 'What I’m working toward');
    const area = el(mission, 'textarea');
    area.maxLength = 700;
    area.value = goals.mission;
    area.placeholder = 'Describe the result you want and your timeframe.';
    el(body, 'h3', 'Course priorities');
    el(
      body,
      'p',
      'General plans start with one unfinished lesson per active course, in order. Asking for a specific topic takes priority.',
    );
    const rows = el(body, 'div');
    const order = [...new Set([...goals.items.map(([id]) => id), ...courses.map((c) => c.id)])];
    for (const id of order) {
      const c = course(id);
      if (!c) continue;
      const saved = goals.items.find(([key]) => key === id);
      const card = el(rows, 'div', null, 'goalRow');
      card.dataset.course = id;
      const row = el(card, 'div', null, 'row');
      const title = el(row, 'label');
      const tick = el(title, 'input');
      tick.type = 'checkbox';
      tick.checked = !!saved && !goals.paused?.includes(id);
      title.append(c.title);
      const promote = button(
        row,
        'Make first',
        () => {
          rows.prepend(card);
          tick.checked = true;
          card.scrollIntoView({ block: 'nearest' });
        },
        'promote',
      );
      promote.setAttribute('aria-label', 'Make ' + c.title + ' first');
      const lessons = visible(c);
      const next = lessons.find((l) => !complete(c, l));
      const progress = lessons.filter((l) => complete(c, l)).length;
      el(
        card,
        'small',
        progress +
          ' / ' +
          lessons.length +
          ' lessons complete' +
          (next ? ' · Next up — ' + next.title : ' · Review your independent work'),
      );
      const input = el(card, 'textarea');
      input.setAttribute('aria-label', c.title + ' goal');
      input.maxLength = 320;
      input.value = saved?.[1] ?? c.summary;
      input.oninput = () => {
        tick.checked = true;
      };
    }
    el(body, 'p', 'Lesson counts track activity. Use your lab results to judge proficiency.');
    const permission = el(body, 'label', null, 'goalOpt');
    const share = el(permission, 'input');
    share.type = 'checkbox';
    share.checked = !!goals.share;
    permission.append('Include active goals in AI requests');
    el(
      body,
      'small',
      'The coordinator gets all active goals. Individual chats get the overall goal and the relevant course goal. Changes apply to new requests. Earlier messages may still mention previous goals.',
    );
    const footer = el(dialog, 'div', null, 'row');
    const status = el(footer, 'small', 'Saved in this browser');
    status.setAttribute('role', 'status');
    button(
      footer,
      'Save goals',
      () => {
        const items = [],
          paused = [];
        for (const card of rows.children) {
          const id = card.dataset.course;
          const input = card.querySelector('textarea');
          const value = input.value.trim();
          if (!card.querySelector('input').checked) paused.push(id);
          else if (!value) {
            status.textContent = 'Add a goal or uncheck the course.';
            input.focus();
            return;
          }
          items.push([id, value]);
        }
        const next = { mission: area.value.trim(), items, paused, share: share.checked };
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          status.textContent = 'Storage unavailable. Changes were not saved.';
          return;
        }
        goals = next;
        onChange();
        document.querySelectorAll('.goalAccess').forEach(update);
        dialog.close();
      },
      'primary',
    );
    showSheet(dialog);
  }
  function update(b) {
    b.replaceChildren();
    icon(b, 'target');
    el(b, 'span', 'My goals');
    const n = enabled().length;
    if (n) el(b, 'b', String(n));
    if (b.dataset.home)
      el(b, 'small', goals.share ? 'Included in AI chats' : 'Local planning only');
  }
  function access(host, home = false) {
    const b = button(host, null, edit, 'goalAccess');
    if (home) b.dataset.home = '1';
    update(b);
  }
  return { rank, access, enabled, contextFor, share: () => goals.share };
}
