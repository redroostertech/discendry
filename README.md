# Discendry

Build a personal course with a coding agent, take it in your browser, then share a single HTML file with someone else. The learner needs no account, model, server or installation.

**Early preview.** The player, validation tools and importers run locally with Node.js 22+ and no npm dependencies. The skill guides research and review through your agent. Accuracy and proficiency still require evidence and judgment.

## Open a sample

From a fresh checkout, run the following commands.

```sh
npm test
npm run demo
```

Open `demo.html` in your browser. Try the knowledge check and reload the page. Progress is saved in browser storage when available. Use the same browser and path. Some browsers restrict storage for local files. Clearing storage removes progress.

## Use a coding agent

For Codex, point your agent to [the skill](skills/discendry/SKILL.md) or copy the entire `skills/discendry` directory into a project’s `.agents/skills/` folder. For Claude Code, launch `claude --plugin-dir /absolute/path/to/discendry`. This preview includes plugin manifests for both. It has not been submitted to a directory.

> Use Discendry to build a two-week course on reading business reports. I have 20 minutes per day. Start with a short diagnostic. Verify the sources, include a practical final task and open a local preview.

> Add a second course on calculating margins. Keep my original course and progress. Export the new course alone for review.

## Manage a library

Keep course data in its own workspace. Use one JSON file per course, named for its ID. Start with [the example](examples/reading-data.json). Change the ID and lesson content before adding another course.

```sh
tool=skills/discendry/scripts/course.mjs
node "$tool" add ../my-courses examples/reading-data.json
node "$tool" check ../my-courses
node "$tool" build ../my-courses ../library.html
# After adding or updating courses
node "$tool" refresh ../my-courses ../library.html
# Select one course explicitly for sharing
node "$tool" build ../my-courses ../share.html reading-data
```

Build refuses to overwrite files. Refresh replaces an existing library preview with the full catalog. Keep IDs stable to preserve progress. Each lesson has an outcome, reading, practice, evidence criteria, optional self-checks and sources. Regenerate the page after changes.

## Bring existing content

Use only source material you are allowed to process. No proprietary course packs ship here.

```sh
node skills/discendry/scripts/import.mjs pip /path/to/pip-academy/modules ../my-courses
node skills/discendry/scripts/import.mjs sprint0 /path/to/curriculum ../my-courses
```

The Pip adapter imports lesson text, checks and references and adds generic practice prompts. The Sprint 0 adapter reads an allowlist of student materials and checks audience labels. It renders basic Markdown. Attached files, grading, full Markdown links, original account scores and project bundles are outside this preview. Check every adapted reading before release.

## Sharing and privacy

The HTML contains the included course text and all quiz answers. Share a reviewed single-course export. Keep exam keys, private data and staff notes out of the source. The player makes no background network requests. External source links open on demand. Only open HTML from trusted authors.

## Development

Run `npm test` for the CLI checks. With Playwright and Chrome available, run `node test/browser.cjs` after building the demo. Pass a local two-academy HTML path as an optional argument for desktop and mobile checks. See [the delivery plan](PLAN.md).
