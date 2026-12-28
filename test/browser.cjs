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
