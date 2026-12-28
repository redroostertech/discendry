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

## Study chats

The home composer opens the ongoing Discendry conversation. Try “Plan my week around Swift”, “Quiz me on memory” or “Add a lesson on sampling”. The offline guide searches the catalog, assembles a short plan and adapts existing practice into an editable draft. It does not generate new material with a model. Review the destination, evidence and sources before approving. Offline additions stay in browser storage and are excluded from the original course files and exports.

Use the right dock to open history, start a separate chat or return to the coordinator. Send a response back for review when you want to turn it into a lesson. Chats and plans use the current browser profile and path. Anyone using that profile can read them. Switching between a file and a local web server uses separate storage.

## Goals and coordinator context

Open **My goals** to edit your objective, activate courses and choose which comes first. The offline guide uses this order for general study plans, taking one unfinished lesson per active course before returning for another pass. A specific topic takes precedence. Completion marks track activity, not proficiency.

**Academy context** searches the current catalog, saved lesson notes, individual chat messages and pending lesson proposals in this browser. These records do not include other apps or unsubmitted composer text. Course content lives in the export. Personal state is stored in the browser, with no automatic sync across profiles, devices or origins.

When a local provider bridge is configured, the selected provider receives recent chat and course context. Goal sharing and main-chat retrieval of private excerpts are separate opt-ins. The latter retrieves up to five matching excerpts. Review **Context sent** on a reply for source labels. Previous messages can still contain references to older material. These controls govern the player’s requests, not permissions of an external agent running the authoring skill.

## Study in the player

Search the library or filter by progress. Open a lesson to see the reading and course outline. The panel button in the header opens the outline on small screens. The side arrows move between lessons without marking them complete. The purple line shows your position, while the header counts completed lessons.

Notes and draft questions stay in browser storage for the current course and lesson. They are private to the browser profile, separate from the HTML export and Pip progress sync. Avoid entering sensitive information on a shared device. The study assistant prepares a prompt for you to review and paste into a tutor of your choice. It does not call a provider.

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
node skills/discendry/scripts/import.mjs bootcamp /path/to/curriculum ../my-courses
node skills/discendry/scripts/course.mjs build ../my-courses ../academies.html
```

### Pip Academy

Keep the projects folder beside modules. The player includes readings, knowledge checks, project steps and build prompts. Reading all sections completes a module. Passing the check earns separate credit. Project progress stays separate from lesson points.

Open **Pip progress & account** to carry progress between files. On a signed-in Pip origin, the sync button merges browser and account progress through the existing lesson and project endpoints. Use a separate browser profile per learner. Sync can add progress to an account and cannot undo it. A file opened from disk uses local progress only.

### CodeWithMike Academy

Use a trusted Git checkout and install Git and Info-ZIP. The importer reads tracked paths from the working tree. Use `sprint0` in place of `bootcamp` for orientation alone. Import into a fresh directory for upgrades. Back up your old preview and course files, then refresh at the same path. The full course recognizes earlier orientation completions.

Select Web or Mobile and enter the Monday of orientation week. The standard schedule assumes consecutive weeks. The player shows Eastern cutoffs and the device’s local time. Cohort changes and accommodations take precedence. Lab starters and exercise files are ZIP downloads with a file list. Assigned variants and grading stay with instructors.

Students can prepare a response locally and use their assigned form or repository for delivery. A downloaded draft does not count as a hand-in. To add student links, pass a fourth argument after the output directory to the bootcamp importer. Use a private JSON file keyed by activity ID, for example

```json
{"asmt-s0-1":{"web":"https://example.org/web-form","mobile":"https://example.org/mobile-form"}}
```

Both URLs are visible to anyone with the file. Use student-facing links with access controlled at the destination. Never embed invitation tokens, staff links or student records. Markdown support covers headings, fenced code, simple tables, emphasis and basic HTTPS links. Review adapted content before distribution.

## Sharing and privacy

The HTML contains the included course text and all quiz answers. Share a reviewed single-course export. Keep exam keys, private data and staff notes out of the source. The player makes no background network requests. External source links open on demand. Only open HTML from trusted authors.

## Development

Run `npm test` for the CLI checks. With Playwright and Chrome available, run `node test/browser.cjs` after building the demo. Pass a local two-academy HTML path as an optional argument for desktop and mobile checks. See [the delivery plan](PLAN.md).

For private integration checks, run `node test/parity.mjs /path/to/pip-web /path/to/imported-courses` against a trusted checkout. Run the original site's academy contracts separately. The optional browser test uses simulated account endpoints and checks a sample Web starter with small edits. It requires Chrome, Playwright and unzip.
