# US-041: Compute the sender payload SHA-256

**Labels:** `user-story`, `epic: integrity`, `priority: must`, `area: core`
**Epic:** EPIC-07
**Depends on:** US-019, US-020
**Blocks:** US-011, US-021

## Story

As a **sender**, I want the full payload hashed with SHA-256 before sending, so
that the receiver can prove it reconstructed exactly what I sent.

## Context

The sender computes SHA-256 over the full payload bytes and places it in the
header, using the browser-native `SubtleCrypto`.

## Acceptance Criteria

```gherkin
Feature: Sender hashing

  Scenario: Hash computed over full payload
    Given a text or file payload in memory
    When it is prepared for sending
    Then a SHA-256 is computed over the full payload bytes
    And it is carried in the (repeated) header frame as 64-char lowercase hex
```

## References

- PRD: _Integrity and Delivery_.
- arc42: `05_building_block_view.adoc` (Ingestion & Security).
