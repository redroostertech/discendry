# Discendry delivery plan

**Goal**  A learner describes a skill, gets a course with evidence and practice, and shares it with someone who only has a browser.

## 1 • Prove the portable player
- Keep one versioned JSON format, one offline HTML player and one skill for both coding agents.
- Import the existing Pip lesson catalog and CodeWithMike Sprint 0 student readings locally. Keep original product content outside this repository.
- Add a second course, retain the first course’s progress, and export one course without leaking another.
- Gate the first release on automated checks and a browser walkthrough. Leave the existing websites in place.

## 2 • Finish the two academies
- Pip — bring across project guides, original scoring semantics and account progress. Compare with the existing 56 contract tests before switching traffic.
- CodeWithMike — include track selection, accessible lab starter bundles, deadlines with time zones, and a student-only submission path. Review every asset against its source. Keep instructor grading outside the public bundle.
- Pilot one week with a student on a clean device. Validate that the Hello World artifact runs and the student can explain it independently.

### Release checklist

The local integration is ready for a supervised pilot. Keep existing websites serving learners during validation.

- Confirm both student form destinations with the instructor. Check student permissions, accommodations and the cohort start date.
- Test account sync with an isolated signed-in staging account. Confirm an older read and a new project step survive a second browser sync. Check sign-out on a shared device.
- Use a fresh browser profile and a clean student device. Follow orientation for one week. Download the starter using the keyboard, run the artifact, send a practice submission and confirm receipt. Check the Mobile workflow on a supported device.
- Ask the learner to explain a change and predict the result of another change without coaching. Record blockers and evidence separately from the course. Require a successful independent demonstration and review of the student materials before switching traffic.

## 3 • Prove personal curriculum generation
- Trial the skill in clean Codex and Claude Code installs. Start with a baseline task. Compare sources and log disagreements. Trace every outcome to practice and a novel assessment.
- Have a second reviewer verify accuracy, rights, rubrics and accessibility. Measure retention with a delayed independent task.
- Preserve lesson IDs for compatible updates. Introduce explicit migrations for structural changes. Verify learner progress after an upgrade.

## 4 • Distribute
- Validate signed release artifacts, choose licensing terms and verify the name before public marketing. Test static hosting and include a provenance report with each approved course.
- Add opt-in hosted enrollment or tutoring only when a pilot requires it. Keep reading and practice independent of agent accounts and hosted inference.

A public repository does not authorize publishing private course packs. Only publish a reviewed export with explicit approval.
