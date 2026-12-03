# Research: Physics Response

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

All decisions below resolve Technical Context and edge cases for this increment. They extend 008 without breaking its documented contracts unless explicitly marked additive.

## R-001: Extend 008, do not create a parallel physics system

**Decision**: Physics response is implemented as an additive extension of the existing `PhysicsManager`, `PhysicsMath`, `PhysicsValidation`, `PhysicsDiagnostics`, `PhysicsError`, and 008 contracts. No second manager, no engine hook, and no new runtime dependency is introduced.

**Rationale**: 008 already owns collider registry, fixed-step integration, collision observation, lifecycle, diagnostics, and safety. A parallel system would duplicate authority and risk contract drift. Constitution Principles 2 and 6 require modular extension, not parallel cores.

**Alternatives considered**: New `PhysicsResponseManager` or separate simulation pass was rejected due to duplicate state/identity ownership. Event/callback response hooks were rejected by 008 observation style and FR-020.

## R-002: Body type vocabulary and backward-compatible defaults

**Decision**: Add frozen `BodyType` enum with `STATIC`, `KINEMATIC`, `DYNAMIC`. Default body type is `KINEMATIC`. Default `mass` is `1` for all body types; default `restitution` is `0`. Kinematic bodies keep 008 behavior: they integrate by explicit velocity/step and are not moved by collision impulses. Dynamic bodies participate in impulse response. Static bodies do not integrate velocity and are not moved by response.

**Rationale**: 008 colliders moved by explicit velocity and only reported collisions. Defaulting to `KINEMATIC` preserves that baseline while making response opt-in through `DYNAMIC`. Defaults are deterministic and simple. FR-002/FR-005 require documented defaults and backward compatibility.

**Alternatives considered**: Default `DYNAMIC` was rejected because it would change 008 behavior by resolving overlaps. Default `STATIC` was rejected because it would stop velocity integration. A boolean `responsive` flag was rejected as less expressive than body types.

## R-003: Mass and restitution validation

**Decision**: `bodyType` must be one of `BodyType` values. `mass` must be a finite number greater than 0 for all body types; it is stored as metadata but only dynamic bodies use mass in impulse math. Static/kinematic are treated as infinite mass for response calculations, regardless of stored mass metadata. `restitution` must be a finite number in inclusive range `0..1`. Invalid values reject `INVALID_COLLIDER_VALUE` with field `bodyType`, `mass`, `restitution`, or `properties`.

**Rationale**: Finite positive mass avoids divide-by-zero and non-deterministic impulses. Restitution range 0..1 covers inelastic to perfectly elastic without energy amplification. Using infinite-mass response behavior for static/kinematic matches common 2D physics expectations and keeps FR-009/FR-010 clear.

**Alternatives considered**: Allowing mass 0 or Infinity for dynamic bodies was rejected as invalid/non-physical for impulse division. Allowing restitution > 1 was rejected due to energy growth instability. Separate error codes for every response field were rejected to keep error vocabulary compact; `INVALID_COLLIDER_VALUE` with field details is sufficient and consistent.

## R-004: Additive snapshot and API shape

**Decision**: `ColliderSnapshot` keeps existing 008 fields and order, then appends additive fields in order: `bodyType`, `mass`, `restitution`. `register()` options gain optional `bodyType`, `mass`, `restitution`. Add `setBody(target, bodyType, mass, restitution)` (or equivalent documented method name in contracts) for atomic response-property updates; alternatively allow individual setters only if atomicity is preserved. Preferred: a single `setBody`/`setMaterial`-style method is not required; use `setBodyType`, `setMass`, `setRestitution`? No - atomicity and API clarity favor `setBody(target, { bodyType, mass, restitution })`? To keep parity with existing style, add `setBody(target, properties)` accepting a plain object with any of `bodyType`, `mass`, `restitution`, validating and applying atomically. Also export `BodyType`.

**Rationale**: Additive fields preserve 008 readers. A single atomic body-properties update avoids partial updates when multiple related fields are invalid. Exporting `BodyType` gives stable programmatic values.

**Alternatives considered**: Inserting fields into middle of snapshot was rejected as breaking field order contract. Separate non-atomic setters were rejected due to FR-018 atomicity complexity and unnecessary API surface.

## R-005: Impulse response model

**Decision**: Response uses 2D impulse resolution for overlapping enabled pairs after integration. For each participating pair, compute a contact normal from overlap geometry (minimum penetration axis for rect-rect; center delta for circle-circle; closest-point delta for rect-circle). Use restitution `e = min(a.restitution, b.restitution)` as clarified in spec; min is deterministic and prevents bouncy static surfaces from over-amplifying. Relative velocity along normal: `vn = dot(vb-va, n)`. If `vn > 0`, skip impulse (separating). Inverse mass: dynamic = `1/mass`, static/kinematic = `0`. Impulse scalar `j = -(1+e)*vn / (invA+invB)`. Apply to dynamic only: `va -= j*invA*n`, `vb += j*invB*n`. Kinematic/static velocities unchanged by impulse.

**Rationale**: This gives deterministic, standard 2D response for supported shapes without friction/rotation. Min restitution is stable and conservative; average was considered but min avoids surprising bounces. FR-008/FR-009/FR-010/FR-012 require deterministic rules.

**Alternatives considered**: Average restitution was considered; min selected per clarification for deterministic conservative behavior. Reflecting velocity by speed only was rejected as physically incorrect. Full solver/iterative constraints were rejected as too complex for increment.

## R-006: Positional correction / overlap resolution

**Decision**: Apply deterministic positional correction after impulse for overlapping pairs where at least one body is dynamic and pair participates in response. Use minimum translation vector (MTV) from overlap geometry. Correction weight by inverse mass: dynamic gets proportionate share; static/kinematic treated as infinite mass. A small slop (e.g. 0.01) and percent (e.g. 0.8) may be used if deterministic and documented; to keep first increment simple and deterministic, use full MTV split by inverse mass with no random jitter. Static and kinematic positions are not changed by response correction.

**Rationale**: Velocity-only impulse can leave bodies overlapping, causing repeated/residual collisions. Positional correction makes response observable and stable. FR-008 says "velocities and/or positions adjusted..." so correction is allowed.

**Alternatives considered**: No positional correction was rejected because overlaps would persist unnaturally. Correcting kinematic/static bodies was rejected by FR-009/FR-010.

## R-007: Step sequencing

**Decision**: `step(delta)` keeps 008 sequence with response inserted deterministically: validate delta/disposed; capture pre-step enabled overlap set for transition reporting as 008 does; integrate enabled colliders by body rules (STATIC: no integration; KINEMATIC and DYNAMIC: integrate velocity); resolve collision response on post-integration overlaps in deterministic pair order; increment stepCount; compute post-step observation using enabled overlap set and 008 transition diff rules; record operation. Response resolution may adjust velocities/positions of dynamic bodies only.

**Rationale**: Preserves 008 observation semantics as much as possible while making response visible after step. Deterministic ordering is required by FR-012.

**Alternatives considered**: Resolve before integration was rejected because it would use stale positions. Multiple solver iterations were deferred; single deterministic pass in pair-id order is sufficient for first increment and easier to test.

## R-008: Pair participation and ordering

**Decision**: Collision detection/observation continues to include enabled overlapping pairs per 008. Response participation excludes pairs where neither body can be dynamically affected, or where any body is disabled/released/destroyed. Static-static: no response. Static-kinematic: no response. Kinematic-kinematic: no response. Dynamic-dynamic: both respond. Dynamic-static: dynamic responds. Dynamic-kinematic: dynamic responds; kinematic unchanged. Pairs processed in ascending `firstId`, then `secondId` order.

**Rationale**: Matches FR-009/FR-010/FR-011. Deterministic order prevents order-dependent jitter differences.

**Alternatives considered**: Random or insertion order was rejected. Treating kinematic as dynamic in response was rejected by FR-010.

## R-009: Non-finite output safety

**Decision**: Any response calculation producing non-finite velocity or position must not be committed. The operation rejects with `INVALID_COLLIDER_VALUE` (or dedicated code if added; prefer existing code) and atomicity guarantees apply. Normal calculations should avoid non-finite values given validated inputs; guards are defensive.

**Rationale**: FR-013 requires no silent non-finite state. Atomic rejection preserves trust.

**Alternatives considered**: Clamping non-finite to zero was rejected as silent corruption.

## R-010: Diagnostics and observation compatibility

**Decision**: Keep existing 008 `CollisionObservation` fields/order unchanged. No response metadata added to observation in first increment unless needed; snapshots expose response properties. Diagnostics keep existing fields/order and may append additive fields only if justified; first increment avoids diagnostic field-order break by not adding fields unless required. `lastOperation` operation names may include `setBody`.

**Rationale**: FR-014/FR-016 require compatibility and bounded/frozen diagnostics. Minimal additive surface reduces regression risk.

**Alternatives considered**: Adding per-pair impulse data to observation was deferred; can be future additive field.

## R-011: Release/disposal/lifecycle/engine contract

**Decision**: All 008 release/disposal/lifecycle rules remain. Response properties are cleared/reset as part of record retirement like other dynamic fields. Engine integration remains unchanged; no `engine.info` changes. `attachPhysics` behavior unchanged.

**Rationale**: FR-017/FR-019.

**Alternatives considered**: None - contracts are mandatory.

## R-012: Validation commands and test strategy

**Decision**: Use Docker Compose only. Add/extend unit tests for body properties, validation, impulse math, response resolution, and diagnostics; extend integration tests for engine lifecycle and soak. Deterministic fixtures cover static-dynamic, dynamic-dynamic, kinematic-dynamic, restitution 0/1, stacked overlaps, disabled/released exclusion, and invalid input atomicity.

**Rationale**: FR-020, SC-001-SC-006.

**Alternatives considered**: Browser-only tests rejected.