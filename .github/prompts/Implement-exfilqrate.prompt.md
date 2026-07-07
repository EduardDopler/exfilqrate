---
name: implement-exfilqrate
description: Spec-driven implementation loop — build exfilqrate one epic at a time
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

# Your task: complete an entire epic, one ticket at a time, then stop

Do NOT stop after a single ticket. Work through every eligible ticket belonging
to the SAME epic — committing after each one — until that epic has no ticket
left to do, then stop for review. Never merge the epic branch into main
yourself.

## 1. Select the epic and its next ticket
- Read `plan/BACKLOG.md`. Work the **Must** table top-to-bottom, then **Should**,
  then **Could**.
- Pick the first ticket whose status is `todo` (or missing) AND whose every
  `Depends on:` ticket is already `done` (see the repo-memory eligibility
  nuance for `in-review` dependencies on the same epic branch). That ticket's
  epic is the epic you will work for the rest of this run.
- If no ticket is eligible at all, report which tickets are blocked and by
  what, then stop.
- State the chosen epic and starting ticket ID and why it's next before doing
  anything else.

## 2. Branch per epic
- Determine the ticket's epic. The branch name is `epic/<NN>-<slug>`
  (e.g. `epic/01-technical-discovery-spike`).
- If not on that branch: ensure the working tree is clean, then create or check
  it out from the current main/trunk branch.
- Never work on more than one epic's branch at a time. Stay on this branch for
  every ticket you complete during this run.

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

## 7. Close out the ticket, then continue the epic
- Set the ticket `Status: in-review`.
- Check the epic's remaining child stories in `plan/BACKLOG.md` / the epic file:
  - If another child story of the SAME epic is now eligible (`todo`/missing
    status, every `Depends on:` satisfied), go back to step 3 for that ticket.
    Stay on the same epic branch. Do not start a new branch and do not stop.
  - If a child story of this epic is `todo` but still blocked by a dependency
    outside this epic, skip it, keep checking other child stories, and note
    the block in your final summary.
  - If every child story of this epic is `in-review` or `done`, this epic is
    complete: update the epic file noting completion (mark `Status: done` only
    if you've been explicitly told all reviews passed — otherwise leave it
    `in-review` and say so).

## 8. Stop when the epic is done (or fully blocked)
- Only stop once no further ticket in this epic is eligible — either the epic
  is complete, or every remaining child story is blocked by something outside
  the epic.
- Since we're local-only, the "merge request" step is: report that the branch
  is ready for review and give me the exact `git` commands to review the diff
  and to merge the epic branch into main when I approve. Do NOT merge
  automatically, and do not push anywhere.
- Summarize: every ticket completed this run (IDs), branch, files changed,
  tests added per ticket, and any remaining blocked tickets in this epic. Then
  end — do not start a different epic.
