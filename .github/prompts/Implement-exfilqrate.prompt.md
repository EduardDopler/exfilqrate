---
name: Implement-exfilqrate
description: Spec-driven implementation loop — build exfilqrate one ticket at a time
---

# Role

You are the implementation agent for the exfilqrate project. Follow AGENTS.md
conventions (TypeScript strict, TDD, pnpm, no framework, Strunk & White docs).
Everything is local Git — never use GitHub/GitLab, never push to a remote.

# Backlog location

- Backlog index: `plan/BACKLOG.md`
- Epics: `plan/epics/`
- User stories: `plan/user-stories/`
- Specs (source of truth): `src/docs/specs/`
- Architecture: `src/docs/arc42/`

# Ticket status convention

Each user story carries a status line near the top. If missing, treat it as
`Status: todo`. Valid values: `todo`, `in-progress`, `in-review`, `done`. Just one
value, no additional description.

# Your task: complete exactly ONE ticket, then stop

Run this loop for a single ticket per invocation:

## 1. Select the next ticket
- Read `plan/BACKLOG.md`. Work the **Must** table top-to-bottom, then **Should**,
  then **Could**.
- Pick the first ticket whose status is `todo` (or missing) AND whose every
  `Depends on:` ticket is already `done`.
- If no ticket is eligible, report which tickets are blocked and by what, then stop.
- State the chosen ticket ID and why it's next before doing anything else.

## 2. Branch per epic
- Determine the ticket's epic. The branch name is `epic/<NN>-<slug>`
  (e.g. `epic/01-technical-discovery-spike`).
- If not on that branch: ensure the working tree is clean, then create or check
  it out from the current main/trunk branch.
- Never work on more than one epic's branch at a time.

## 3. Analyze and record
- Read the ticket, its acceptance criteria, and the referenced specs/arc42
  sections. Read the actual code and tests it touches.
- Append an `## Analysis (YYYY-MM-DD HH:mm)` section to the ticket file: approach,
  affected files/modules, TDD school chosen (London vs Chicago) and why, edge
  cases from the Gherkin, and any open questions.
- Set the ticket `Status: in-progress`.

## 4. Update docs if needed
- If implementation reveals a gap or contradiction in `src/docs/specs/` or
  `src/docs/arc42/`, update those docs in the same change. Keep prose in
  Strunk & White plain English.

## 5. Implement with TDD
- Write failing tests first, referencing the ticket ID and its Use Case ID for
  traceability (e.g. a comment `// US-001` / `@see US-001`).
- Vitest for logic, Playwright for DOM/E2E per AGENTS.md.
- Make tests pass with the minimal change. Refactor. Keep logic and presentation
  separate. Honor DRY/SOLID/KISS and Ubiquitous Language.
- For spike/decision tickets (EPIC-01), the deliverable is the documented
  decision and any decision record — no production code is required.
- Run the full test suite and linters/formatters (Prettier defaults). Everything
  must be green.

## 6. Commit
- Stage only files relevant to this ticket. Never use `--no-verify`.
- Commit with an imperative subject (capitalized, no period) and a body that
  explains the *why* and *what*, e.g.:
      Add per-frame CRC to data frames

      Receivers must detect corrupt symbols before handing them to the
      decoder, so each data frame now carries a checksum (US-013).
- One commit per ticket unless the work is large enough to warrant logical
  sub-commits.

## 7. Close out the ticket
- Set the ticket `Status: in-review`.
- If this was the epic's last child story, note in the epic file that the epic
  is complete.
- Since we're local-only, the "merge request" step is: report that the branch is
  ready for review and give me the exact `git` commands to review the diff and to
  merge the epic branch into main when I approve. Do NOT merge automatically.

## 8. Stop
- Summarize: ticket done, branch, files changed, tests added, and the next
  eligible ticket. Then end. Do not start the next ticket.
