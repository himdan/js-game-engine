# Determinism Contract

## Requirements

- Fixed delta from `DemoConfig.fixedDelta`; accumulator bounded by `maxStepsPerFrame`.
- Input applied from scripted frames in ascending frame order; held-action semantics documented.
- No randomness, wall-clock time, locale-dependent formatting, or network in simulation.
- Asset payloads in tests are deterministic fakes; browser assets do not affect simulation math.
- Entity iteration and collision pair order use stable ascending ids.

## Observable output

For each step, tests may capture:

- `DemoGameState` frozen snapshot
- ordered collision/trigger observations
- ordered render command tuples (kind + transform fields + sprite frame)

Two runs with identical config, scene definition, and script MUST produce identical serialized output (SC-002).

## Failure behavior

If a required subsystem is absent, initialization fails with a documented message before any steps run; no partial output is compared.
