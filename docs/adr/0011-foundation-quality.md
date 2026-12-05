# ADR-0011: Foundation Quality and Roadmap Alignment

**Status**: Accepted
**Date**: 2026-12-03
**Feature**: `specs/011-foundation-quality`

## Context

Roadmap governance required accurate milestone status, CI, quality gates, and ADR coverage. The repository had implemented features 001-010 but the roadmap still reported Phase 0.

## Decision

- Add Node built-in scripts for `lint`, `build`, and `validate`; keep zero runtime dependencies.
- Add a GitHub Actions CI workflow running lint, tests, and build on Node 20.
- Update `roadmap.md` with evidence-based milestone status and a Phase 0-12 traceability matrix.
- Backfill ADRs for implemented features and align README documentation.

## Consequences

- Roadmap and docs now reflect the real state.
- Quality gates are machine-checkable in Docker and CI.
- Remaining roadmap gaps are explicit planned features, not hidden status drift.
