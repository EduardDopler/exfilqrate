# US-038: Deliver verified text

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-042, US-035
**Blocks:** —

## Story

As a **receiver**, I want the verified text shown read-only with explicit actions,
so that I can copy, save, or download it deliberately.

## Context

After verification, show the verified text in a read-only box and offer Copy and
Save/Download. The app never auto-saves. Copy stays disabled until verification.

## Acceptance Criteria

```gherkin
Feature: Text delivery

  Scenario: Verified text and actions
    Given a text payload passed hash verification
    When delivery is shown
    Then the verified text appears in a read-only box
    And Copy and Save/Download actions are offered

  Scenario: No auto-save
    Given verification succeeded
    When delivery is shown
    Then nothing is saved or downloaded automatically
```

## References

- PRD: _Integrity and Delivery_ (text).
- Use Case: UC-04.
- System Use Cases: SI-3.

## Analysis (2026-07-08 09:15)

**Approach:** Add a new receiver module `src/app/receiver/delivery.ts` holding
pure, DOM-free logic for turning a completed+verified transfer into
deliverable content: `decodeVerifiedText(payload)` (UTF-8 decode via
`TextDecoder`, exact round trip, no normalization — mirrors the
CRLF-preservation guarantee `createTextPayload` already gives on the sender
side, US-019) and a fixed `TEXT_DOWNLOAD_FILE_NAME` constant (text payloads
have no original file name, unlike US-040's file payloads, so a descriptive
fixed name is used for the download). A new `src/app/receiver/ui/delivery-panel.ts`
(presentation only, same split as `verification-panel.ts`) renders a
`role="region" aria-label="Delivery"` container that stays hidden until
`TransferVerification` reports `"verified"` **and** `TransferCollection`
reports `"complete"` (the two states are produced by the same pipeline and
become true together, but both are checked defensively since `verification`
only narrows `collection`'s state, not vice versa). When shown for a text
payload (`header.pt === "text"`): a read-only `<textarea>` holds the exact
text, plus a Copy button (`navigator.clipboard.writeText`, same optional-
chained pattern as `verification-panel.ts`'s hash copy) and a Save/Download
button (in-memory `Blob` → `URL.createObjectURL` → a hidden `a[download]`
→ `.click()` → deferred `URL.revokeObjectURL`, per SI-3's processing steps).
Wired into `screen.ts` alongside the existing panels.

**Affected files:** `src/app/receiver/delivery.ts` (new),
`src/app/receiver/delivery.test.ts` (new), `src/app/receiver/ui/delivery-panel.ts`
(new), `src/app/receiver/ui/screen.ts` (wire the new panel),
`e2e/receiver-delivery.spec.ts` (new).

**TDD school:** Chicago for `delivery.ts` (real `TextDecoder`, no mocks —
same style as `partial-text.test.ts`). The DOM layer
(`delivery-panel.ts`) gets no Vitest test per this project's established
"Vitest logic-only / Playwright for DOM" split (repo memory); its e2e
coverage stays scaffold-only for the same reason every other EPIC-06 delivery-
adjacent ticket's e2e does (repo memory: real optical round trips are out of
scope until EPIC-10's US-054) — it only asserts the Delivery region stays
hidden absent a completed+verified transfer.

**Edge cases from the Gherkin:** "Verified text and actions" (read-only box +
Copy/Save-Download appear) and "No auto-save" (nothing happens merely by
showing delivery — both actions are click-triggered, never invoked from the
`render()` function itself).

**Open questions:** none — US-040 (file) and US-039 (image) will extend the
same `delivery.ts`/`delivery-panel.ts` pair with their own branches on
`header.pt`, kept out of this commit's scope.
