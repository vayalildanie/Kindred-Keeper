# Design docs and step plans

Specs say what to build and why; plans are the step-by-step tasks that built it. The current ones:

| Date | Spec | Plan | State |
| --- | --- | --- | --- |
| 2026-11-25 | `specs/2026-11-25-yaml-character-format-design.md` (the YAML format) | `plans/2026-11-29-yaml-format-core.md` | Done (1.0) |
| 2026-11-29 | (same format, the app on it) | `plans/2026-11-29-yaml-app-neon.md` | Done (1.0) |
| 2026-11-30 | `specs/2026-11-30-v1.02-willpower-aliases-cleanup-design.md` | `plans/2026-11-30-v1.02-willpower-aliases-cleanup.md` | Done (1.02) |
| 2026-11-30 | `specs/2026-11-30-blood-surge-design.md` | `plans/2026-11-30-blood-surge.md` | Done (1.02) |
| 2026-11-30 | `specs/2026-11-30-mend-rest-design.md` | `plans/2026-11-30-mend-rest.md` | Done (1.02) |
| 2026-11-30 | `specs/2026-11-30-roll-syntax-help-design.md` | (no separate plan) | Done (1.02) |
| 2026-12-01 | `specs/2026-12-01-dice-symbols-receipt-focus-design.md` | `plans/2026-12-01-dice-symbols-receipt-focus.md` | Done (live) |
| 2026-12-01 | `specs/2026-12-01-mend-rest-agg-chaining-design.md` | (none: small change, built test-first from the spec) | Done (live) |
| 2026-12-01 | `specs/2026-12-01-powers-page-stage1-design.md` | `plans/2026-12-01-powers-page-stage1.md` | Stage 1 done (1.04, live); stage 2 waits on the unlocked Powers design |
| 2026-12-02 | `specs/2026-12-02-format-1.04-design.md` (replaces the 2026-11-25 header and Disciplines parts) | `plans/2026-12-02-format-1.04.md` | Done (1.04, live) |
| 2026-12-02 | `specs/2026-12-02-powers-locked-view-design.md` | `plans/2026-12-03-powers-locked-view.md` | Done (1.04, live) |
| 2026-12-03 | `specs/2026-12-03-xp-spending-design.md` | `plans/2026-12-03-xp-spending.md` | Done (1.04, live) |
| 2026-12-03 | `specs/2026-12-03-v1.05-design.md` (1.05 working doc: part A play, editing and spending states with receipts in the file; B buying powers; C creation moved to 1.09) | `plans/2026-12-07-v1.05-part-a.md` (part A), `plans/2026-12-07-v1.05-part-b.md` (part B) | Part A live 2026-12-07; part B live 2026-12-08; part C moved to 1.09 |
| 2026-12-08 | (1.06 UI polish: empty receipt dice key, desktop Powers tooltips, inline notes, Powers badge cleanup, specialties draft) | `plans/2026-12-08-v1.06-ui-polish.md` | Done (1.06, live) |
| 2026-12-09 | `specs/2026-12-09-v1.07-roll-syntax-design.md` (strict `(pool)` syntax, aliases & auto-expand, `specialty`, inline `bs`, `redo`, reference keys) | `plans/2026-12-09-v1.07-roll-syntax.md` | Done (1.07) |
| 2026-12-09 | `specs/2026-12-09-v1.08-command-key-chips-design.md` (eight-box Command Key, regrouped chips with `clear`, `heal` removed) | `plans/2026-12-09-v1.08-command-key-chips.md` | Done (1.08) |
| 2026-12-10 | [Story editors and Powers tooltip layering](specs/2026-12-10-v1.09-story-editors-design.md) | [Native TDD plan](plans/2026-12-10-v1.09-story-editors.md) | Done (1.09, live) |
| 2026-12-14 | (no separate spec) | `plans/2026-12-14-v1.09-layout-margins.md` (margins, trait columns 3 or 1, neon icon) | Done (1.09). The 2026-11-30 character-creation draft was removed (tabled; in git history) |
| 2026-12-22 | `specs/2026-12-22-v1.10-compact-frame-design.md` (folding left column, centre capped at its 1280 look, control sizes, tab icon, legal notes; look: `docs/mockups/v1.10-look.html`) | `plans/2026-12-22-v1.10-compact-frame.md` | Done (1.10, live) |
| 2026-12-24 | `specs/2026-12-24-v1.11-diff-chip-clan-names-design.md` (Diff chip and chip order, clan names at every height; look: `docs/mockups/v1.11-look.html`) | `plans/2026-12-24-v1.11-diff-chip-clan-names.md` | Done (1.11, live) |
| 2026-12-24 | `specs/2026-12-24-v1.12-odds-willpower-notes-design.md` (odds, Willpower preview and chip, half-typed Diff, × on the preview, Notes; look: `docs/mockups/v1.12-look.html`) | `plans/2026-12-24-v1.12-odds-willpower-notes.md` | Done (1.12, live) |
| 2026-12-27 | `specs/2026-12-27-v1.13-specialties-convictions-design.md` (specialties on Core, maximums while locked, convictions, advantages and flaws; look: `docs/mockups/v1.13-look.html`) | `plans/2026-12-27-v1.13-specialties-convictions.md` | Done (1.13, live) |
| 2026-12-28 | `specs/2026-12-28-v1.14-generation-dots-limits-design.md` (Blood Potency by generation, editing advantages and flaws, specialty limits and prices, Disciplines in rolls, folding cards; look: `docs/mockups/v1.14-look.html`) | `plans/2026-12-28-v1.14-generation-dots-limits.md` | Done (1.14, live) |
| 2026-12-28 | `specs/2026-12-28-v1.14-patch-design.md` (advantages and flaws in rolls, Common Disciplines, folding Trait costs, wording) | `plans/2026-12-28-v1.14-patch.md` | Done (1.14 patch, live) |
| 2026-12-28 | `specs/2026-12-28-v2.0-file-notes-design.md` (predator types in the file notes, notes on Core, the switch on More, template) | `plans/2026-12-28-v2.0-file-notes.md` | Done (2.0, live) |
| 2026-12-28 | `specs/2026-12-28-v2.0-testing-design.md` (testing strategy: rolls, experience, character files; the `undo` damage fix) | `plans/2026-12-28-v2.0-testing.md` | Done (2.0, live) |
| 2026-12-29 | `specs/2026-12-29-v2.0-domain-design.md` (`kindred-keeper.dev` on Cloudflare, published by GitHub beside GitHub Pages) | none | Publishing built; domain not connected yet |
| 2026-12-24 | `specs/2026-12-24-connectivity-rooms-research.md` (rooms, shared commands, Google login on Firebase) | none | Research only; not scheduled |

Older specs and plans (the JSON-era design of 2026-11-05 and the four plans of 2026-11-10) were removed in 1.02;
they are in git history (for example `git show 2cf62b1:docs/superpowers/plans/2026-11-10-kindredkeeper-ship.md`).
`docs/ROADMAP.md` is the task list; this folder is the reasoning behind it.
