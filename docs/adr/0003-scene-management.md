# ADR-0003: Scene Management

**Status**: Accepted
**Date**: 2026-11-29
**Feature**: `specs/003-scene-management`

## Context

The engine needs structured scene transitions and one active scene receiving deterministic frame hooks.

## Decision

- Add `Scene` and `SceneManager` with flat named registry, one active scene, explicit lifecycle transitions, and frozen diagnostics.
- Engine hands off update/render to the active scene; hook failures are contained and reported with stable `SceneError` codes.

## Consequences

- Scene behavior is deterministic and engine-owned.
- No nested scene graphs or persistence in this increment.
