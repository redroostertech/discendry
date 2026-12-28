// Shared by the offline player and parity tests. Inputs may be partial browser or account snapshots.
export function pipProgress(lessons, ...inputs) {
  const modules = Object.create(null),
    projects = Object.create(null);
  for (const l of lessons) {
    const mod = l.kind === 'module',
      collection = mod ? 'modules' : 'projects',
      list = mod ? 'sections' : 'steps',
      flag = mod ? 'checkPassed' : 'built';
    const entries = inputs
      .map((x) => x?.[collection])
      .filter((x) => x && Object.hasOwn(x, l.id))
      .map((x) => x[l.id])
      .filter(Boolean);
    const ids = l.parts
      .map((s) => s.id)
      .filter((id) => entries.some((e) => Array.isArray(e[list]) && e[list].includes(id)));
    const yes = entries.some((e) => e[flag] === true);
    if (ids.length || yes) (mod ? modules : projects)[l.id] = { [list]: ids, [flag]: yes };
  }
  return { v: 1, modules, projects };
}
export function pipScore(lessons, progress) {
  const normalized = pipProgress(lessons, progress);
  const tracks = new Map(),
    complete = new Set();
  let points = 0,
    completed = 0,
    finished = 0,
    stepsDone = 0,
    checksPassed = 0;
  for (const l of lessons) {
    if (l.kind === 'module') {
      const entry = normalized.modules[l.id],
        read = entry?.sections.length || 0;
      const all = read > 0 && read === l.parts.length;
      points += 10 * read + (entry?.checkPassed ? 40 : 0) + (all ? 50 : 0);
      if (entry?.checkPassed) checksPassed++;
      if (all) {
        completed++;
        complete.add(l.id);
      }
      tracks.set(l.group, all && tracks.get(l.group) !== false);
    } else {
      const entry = normalized.projects[l.id],
        steps = entry?.steps.length || 0;
      if (l.kind === 'project') stepsDone += steps;
      if (entry?.built || (steps > 0 && steps === l.parts.length)) {
        complete.add(l.id);
        if (l.kind === 'project') finished++;
      }
    }
  }
  points += 150 * [...tracks.values()].filter(Boolean).length;
  const level = [
    [3800, 'Ready to build'],
    [2500, 'Planning with it'],
    [1400, 'Comfortable'],
    [500, 'Getting it'],
    [0, 'Curious'],
  ].find(([at]) => points >= at)[1];
  return { points, level, complete, completed, finished, stepsDone, checksPassed };
}
export async function syncPip(lessons, data, post) {
  const project = lessons.find((l) => l.kind === 'project');
  const a = await post('/pip/learn/progress', { v: 1, modules: data.modules });
  if (a.stored !== 'account' || !a.progress?.modules)
    throw Error('Sign in to Pip on this site, then retry.');
  const b = await post('/pip/learn/projects/' + project.id + '/step', {
    v: 1,
    projects: data.projects,
  });
  if (b.stored !== 'account' || !b.progress?.projects)
    throw Error('Project sync incomplete. Retry after signing in.');
  return pipProgress(lessons, data, a.progress, b.progress);
}
// Week one is orientation. Every later sprint takes two weeks. Compute wall time in Eastern even across DST.
export function deadline(l, monday) {
  if (!/^S[0-8]$/.test(l.group)) return null;
  const sprint = Number(l.group[1]);
  const slot = l.kind === 'assessment' ? Number(l.session.split('.')[1]) : 0;
  const offset =
    l.kind === 'project'
      ? sprint
        ? 13
        : 6
      : l.kind === 'assessment'
        ? [null, 1, 3, 6, 8, 10][slot]
        : null;
  if (offset == null) return null;
  const hour = offset % 7 === 6 ? 18 : 23,
    minute = hour === 18 ? 0 : 59;
  const days = (sprint ? 2 * sprint - 1 : 0) * 7 + offset;
  const relative =
    'Week ' +
    (1 + Math.floor(days / 7)) +
    ' ' +
    ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][days % 7] +
    (hour === 18 ? ' 6:00 PM' : ' 11:59 PM') +
    ' Eastern';
  if (!monday) return { relative };
  const first = Date.parse(monday + 'T00:00:00Z');
  if (
    !Number.isFinite(first) ||
    new Date(first).getUTCDay() !== 1 ||
    new Date(first).toISOString().slice(0, 10) !== monday
  )
    throw Error('Choose a Monday.');
  const noon = new Date(first + days * 86400000 + 16 * 3600000);
  const easternHour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hourCycle: 'h23',
      hour: 'numeric',
    }).format(noon),
  );
  return {
    relative,
    utc: new Date(noon.getTime() + ((hour - easternHour) * 60 + minute) * 60000).toISOString(),
  };
}
