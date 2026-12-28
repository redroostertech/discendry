const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const open = (file) => page.goto(pathToFileURL(file).href);
    await open('demo.html');
    const composer = page.getByLabel('Start a study chat');
    const dock = page.locator('.chatDock');
    const opener = page.getByLabel('Open chats', { exact: true });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await opener.evaluate((button) => button.click());
    const moving = () => dock.evaluate((node) => node.getAnimations().length);
    assert.equal(await moving(), 1);
    await dock.evaluate((node) => node.getAnimations()[0].finished);
    await page.keyboard.press('Escape');
    assert.equal(await moving(), 1);
    await opener.waitFor();
    assert.ok(await opener.evaluate((button) => document.activeElement === button));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await opener.click();
    assert.equal(await moving(), 0);
    await page.keyboard.press('Escape');
    await opener.waitFor();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    console.log('Drawer entrance, Escape, focus return and reduced motion OK');
    await composer.fill('Plan my week');
    await composer.press('Enter');
    await page.getByText('Add to my study plan').click();
    await page.locator('.studyPlan h3').waitFor();
    await page.getByLabel('New chat', { exact: true }).click();
    const input = page.getByLabel('Message', { exact: true });
    await input.fill('Quiz me');
    await input.press('Enter');
    await page.getByText('Send to coordinator').click();
    await page.getByText('Discard', { exact: true }).click();
    await page.reload();
    await page.getByText('Draft discarded.').waitFor();
    await page.getByLabel('Chat history').click();
    await page.locator('.chatHistory .chatRow button').first().click();
    await page.getByLabel('Minimize chats').click();
    console.log('Main chat, plan, separate conversation, handoff and reload OK');
    await page.locator('.card').first().click();
    await page.getByText('6%', { exact: true }).click();
    await page.getByText('Mark complete', { exact: false }).click();
    await page.getByText('Review the questions', { exact: false }).waitFor();
    await page.getByText('20%', { exact: true }).click();
    await page.getByText('Mark complete', { exact: false }).click();
    await page.reload();
    assert.match(await page.locator('main').innerText(), /1 \/ 1/);
    console.log('quiz retry, completion, reload OK');
    await page.getByText('Completed', { exact: true }).click();
    await page.locator('.card').click();
    await page.getByText('Notes', { exact: true }).click();
    const notes = page.getByPlaceholder('Write a note for this lesson…');
    await notes.fill('Try another example');
    await page.reload();
    await page.locator('.card').click();
    await page.getByText('Notes', { exact: true }).click();
    assert.equal(await notes.inputValue(), 'Try another example');
    await page.getByText('Study assistant', { exact: true }).click();
    await page.getByText('Prepare prompt', { exact: true }).click();
    assert.match(await page.getByLabel('Tutor prompt').inputValue(), /Tutor me on/);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await page.locator('.card').click();
    assert.equal(await page.locator('nav').isVisible(), false);
    await page.locator('header .tool').click();
    await page.locator('nav').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('Library filters, local notes, tutor prompt and mobile panel OK');
    const check = await browser.newPage();
    check.setDefaultTimeout(3000);
    const requests = [];
    const { render } = await import('../skills/discendry/scripts/course.mjs');
    const sample = require('../examples/reading-data.json');
    const second = {
      ...sample,
      id: 'charts',
      title: 'Charts',
      lessons: [{ ...sample.lessons[0], title: 'Read a chart' }],
    };
    const demo = render([sample, second]).replace(
      '<title>',
      '<meta name="discendry-bridge" content="test"><title>',
    );
    await check.route('**/*', (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/') return route.fulfill({ body: demo, contentType: 'text/html' });
      if (path === '/providers')
        return route.fulfill({
          json: [{ id: 'codex', name: 'Mock provider', available: true, detail: 'Test' }],
        });
      if (path === '/ask') {
        requests.push(route.request().postDataJSON());
        return route.fulfill({ json: { text: 'Mock reply ' + requests.length } });
      }
      return route.abort();
    });
    await check.goto('http://127.0.0.1:47899/');
    const goals = check.locator('.chatHome .goalAccess');
    await goals.click();
    await check.getByLabel('Make Charts first').click();
    await check.locator('.goalRow textarea').first().fill('Private target');
    await check.getByText('Save goals').click();
    await check.evaluate(() =>
      localStorage.setItem(
        'discendry:v1:charts:percentage-points:notes',
        JSON.stringify('Private notebook'),
      ),
    );
    await check.reload();
    const ask = async (q) => {
      const box = check.getByLabel('Start a study chat');
      await box.fill(q);
      await box.press('Enter');
    };
    await ask('Plan my week');
    assert.match(await check.locator('.chatLog .lessonLink').first().innerText(), /Read a chart/);
    await check.locator('.chatHome .modeButton').click();
    await check.getByText('Mock provider', { exact: true }).first().click();
    await ask('Review my progress');
    await check.getByText('Mock reply 1').waitFor();
    assert.doesNotMatch(JSON.stringify(requests[0]), /Private target|Private notebook/);
    await goals.click();
    await check.locator('dialog[open] .goalOpt input').check();
    await check.getByText('Save goals').click();
    await check.locator('.chatHome').getByText('Academy context').click();
    await check.locator('dialog[open] .goalOpt input').check();
    await check.getByLabel('Close context').click();
    await ask('Review my progress');
    await check.getByText('Mock reply 2').waitFor();
    assert.match(requests[1].context, /Private target/);
    assert.match(requests[1].context, /Private notebook/);
    await check.getByLabel('New chat', { exact: true }).click();
    const followup = check.getByLabel('Message', { exact: true });
    await followup.fill('Charts');
    await followup.press('Enter');
    await check.getByText('Mock reply 3').waitFor();
    assert.match(requests[2].context, /Private target/);
    assert.doesNotMatch(requests[2].context, /Private notebook/);
    await check.close();
    console.log('Goal order, opt-in context and individual chat boundaries OK');
    const guided = await browser.newPage();
    guided.setDefaultTimeout(3500);
    const example = {
      ...sample,
      format: 'guided',
      lessons: [
        {
          ...sample.lessons[0],
          body: '## Predict\n\nWhat is the output?\n\n## Trace\n\n```text\n## inside code\n```',
          recall: 'Recompute with twice as many samples.',
        },
      ],
    };
    await guided.route('**/*', (route) =>
      route.fulfill({ body: render([example]), contentType: 'text/html' }),
    );
    await guided.goto('http://127.0.0.1:47898/');
    await guided.locator('.card').click();
    await guided.locator('.prediction textarea').fill('A test prediction');
    await guided.locator('.stepControls button').last().click();
    assert.equal(
      await guided
        .locator('.stepText pre')
        .innerText()
        .then((s) => s.trim()),
      '## inside code',
    );
    await guided.reload();
    await guided.locator('.card').click();
    await guided.locator('.stepText pre').waitFor();
    await guided.locator('.tabs').getByText('Evidence').click();
    assert.match(await guided.locator('blockquote').innerText(), /A test prediction/);
    await guided.getByText('Independent', { exact: true }).click();
    await guided.evaluate(() => {
      const k = Object.keys(localStorage).find((k) => k.endsWith(':review'));
      localStorage.setItem(k, JSON.stringify({ due: 0 }));
    });
    await guided.getByLabel('Discendry library').click();
    await guided.locator('.recalls summary').first().click();
    await guided.getByText(example.lessons[0].recall).waitFor();
    await guided.close();
    console.log('Guided sections, saved prediction, resume and delayed recall OK');
    if (process.argv[2]) {
      await open(process.argv[2]);
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 840 });
        for (const name of ['Pip Academy', 'CodeWithMike Academy']) {
          await page.getByText(name, { exact: true }).first().click();
          await page.locator('article h1').waitFor();
          console.log(width, name, (await page.locator('nav button').count()) - 1);
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true,
          );
          await page.getByLabel('Discendry library').click();
        }
      }
      await page.setViewportSize({ width: 1280, height: 840 });
      const click = (name) => page.getByText(name, { exact: true }).first().click();
      await click('Pip Academy');
      await page.getByText('Mark section read', { exact: true }).first().click();
      await page
        .getByText(/^10 points/)
        .first()
        .waitFor();
      const questions = await page.evaluate(
        () => courses.find((c) => c.id === 'pip-academy').lessons[0].questions,
      );
      for (const [i, q] of questions.entries())
        await page.locator('fieldset').nth(i).locator('input').nth(q.answer).check();
      await click('Check answers');
      await page.getByText(/^All correct/).waitFor();
      await page.getByLabel('Course section').selectOption('projects');
      await page.locator('nav button').filter({ hasText: 'projects · project' }).first().click();
      await page.getByText('Complete step', { exact: true }).first().click();
      await page.reload();
      const progress = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('discendry:pip:v1')),
      );
      assert.equal(Object.values(progress.modules)[0].checkPassed, true);
      assert.equal(Object.values(progress.projects)[0].steps.length, 1);
      await click('CodeWithMike Academy');
      assert.equal(await page.getByLabel('Course section').inputValue(), 'S0');
      const search = page.getByPlaceholder('Search all lesson titles');
      await search.fill('lab-s0-st1-hello-world');
      await page.locator('nav button').filter({ hasText: '(Web)' }).click();
      await page.getByLabel('Track', { exact: true }).selectOption('mobile');
      assert.match(await page.locator('article h1').innerText(), /Mobile/);
      await page.getByLabel('Track', { exact: true }).selectOption('web');
      async function download(name) {
        const [file] = await Promise.all([page.waitForEvent('download'), click(name)]);
        return file.path();
      }
      const zip = await download('Download starter files (.zip)');
      const { execFileSync } = require('node:child_process');
      const html = execFileSync('unzip', ['-p', zip, 'index-starter.html'], { encoding: 'utf8' });
      assert.match(html, /<h1>/);
      // Exercise the starter in isolation with a minimal sample of learner edits.
      const sample = await browser.newPage();
      const starter = html
        .replace('</head>', '<link rel="stylesheet" href="styles.css"></head>')
        .replace('<h1></h1>', '<h1>Hello World</h1>')
        .replace('<p></p>', '<p>My first page</p>');
      const css = execFileSync('unzip', ['-p', zip, 'styles-starter.css'], { encoding: 'utf8' });
      await sample.route('**/*', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: starter });
        if (path === '/styles.css')
          return route.fulfill({ contentType: 'text/css', body: css + '\nh1 { color: navy; }' });
        if (path === '/scripts.js')
          return route.fulfill({
            contentType: 'text/javascript',
            body: execFileSync('unzip', ['-p', zip, 'scripts.js']),
          });
        return route.abort();
      });
      await sample.goto('https://starter.invalid/');
      assert.equal(await sample.locator('h1').innerText(), 'Hello World');
      assert.equal(
        await sample.locator('h1').evaluate((el) => getComputedStyle(el).color),
        'rgb(0, 0, 128)',
      );
      await sample.close();
      await search.fill('asmt-s0-1');
      await page.locator('nav button').filter({ hasText: 'assessment' }).first().click();
      await page.getByLabel('First Monday').fill('2026-03-02');
      await page.getByText(/Standard deadline.*Tuesday.*2026/).waitFor();
      await page.getByLabel('Your response').fill('My practice response');
      const response = JSON.parse(
        require('node:fs').readFileSync(await download('Download submission'), 'utf8'),
      );
      assert.equal(response.activity, 'asmt-s0-1');
      assert.equal(response.response, 'My practice response');
      console.log(
        'Pip quiz and step persistence, track switching, Hello World ZIP, deadline and submission OK',
      );
      const read = require('node:fs').readFileSync;
      const hosted = await browser.newPage();
      hosted.setDefaultTimeout(5000);
      const paths = [];
      await hosted.route('**/*', async (route) => {
        const req = route.request(),
          path = new URL(req.url()).pathname;
        if (path === '/')
          return route.fulfill({ contentType: 'text/html', body: read(process.argv[2]) });
        if (req.method() !== 'POST') return route.abort();
        paths.push(path);
        return route.fulfill({
          json: { stored: 'account', progress: req.postDataJSON().progress },
        });
      });
      await hosted.goto('https://test.invalid/');
      await hosted.getByText('Pip Academy', { exact: true }).click();
      await hosted.getByText('Mark section read').first().click();
      await hosted.getByText('Pip progress & account').click();
      await hosted.getByText('Sync with signed-in Pip account').click();
      await hosted.getByText('Account synced.').waitFor();
      assert.equal(paths.length, 2);
      assert.equal(paths[0], '/pip/learn/progress');
      assert.match(paths[1], /^\/pip\/learn\/projects\/[a-z-]+\/step$/);
      console.log('Same-origin account sync with simulated endpoints OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
