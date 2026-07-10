# US-066: Author the design brief and app structure map

**Status:** todo

**Labels:** `user-story`, `epic: design`, `priority: should`, `type: docs`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-059, US-060, US-061, US-062, US-063, US-064, US-065
**Blocks:** US-067, US-068, US-069, US-070, US-071, US-072

## Story

As the **project team**, I want a single design brief that maps the app's logical
architecture and its rendered HTML, together with the UX intent, so that a later
design pass — human or LLM — can infer strong, consistent styling without me
locking in a look prematurely.

## Context

Styling has been deferred until the app's behaviour settled. The brief is the
"meet in the middle" deliverable: it captures everything a styling pass needs
without making final visual decisions. It must be detailed enough that an LLM
given only this brief can understand how the app is structured — logically and in
HTML — and propose good, coherent styling.

The brief must be written **after** the EPIC-11 feedback features land, so it
describes the final DOM including the new elements (payload summary, sender
progress gauge, throughput readouts, cleared/reset states).

### The brief must document

- **Logical architecture:** the screens (Sender, Receiver, Calibration,
  shell/mode selection, diagnostics), the state machines and controllers behind
  them, the operation modes, and how New Transfer and reload reset state.
- **HTML/DOM structure:** for each screen, the actual element tree that is
  rendered — landmark roles, headings, regions, forms, live regions
  (`role="status"`/`role="alert"`), the QR/broadcast element, the camera preview,
  the progress grid and gauge, the delivery controls, and the class-name
  conventions already in use (for example `sender-screen__*`,
  `payload-review__*`).
- **Component inventory:** the reusable pieces (buttons, panels, disclosures,
  `<dl>` field lists, toasts) and where they appear.
- **States to style:** empty, in-progress, success, error, and disabled/
  unavailable states for each screen.
- **UX intent** (from EPIC-12): visuals over technical text; extra detail on
  request via tooltips and ephemeral notifications; mandatory light and dark
  mode; a clear, fun success moment; distinct Sender/Receiver/Calibration
  screens with the priorities listed in the epic; flashing-safety and
  reduced-motion constraints.
- **Constraints:** no framework, modern web features, TypeScript strict,
  logic/presentation separation, and the `modern-web-guidance` skill.

## Acceptance Criteria

```gherkin
Feature: Design brief

  Scenario: Brief covers logical and HTML structure
    Given the app after the EPIC-11 features have landed
    When the design brief is written
    Then it describes each screen's logical architecture and its actual rendered
      DOM, including roles, regions, live regions, and existing class conventions

  Scenario: Brief captures UX intent without final visual decisions
    Given the UX intent from EPIC-12
    When the brief is reviewed
    Then it records the intent and constraints but does not fix final colours,
      type, or layout, leaving those to the styling pass

  Scenario: Brief is sufficient for an LLM handoff
    Given only the design brief
    When a styling pass reads it
    Then it can infer the app's structure and states well enough to propose
      coherent styling without reading the source
```

## References

- PRD: _Visual Design and Theming_.
- arc42: `05_building_block_view.adoc` (UI Rendering Core), `08_concepts.adoc`.
- Skill: `modern-web-guidance`.
