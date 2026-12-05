# Data Model: MVP Game

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## DemoGameState (frozen snapshot exposed to tests)

| Field | Type | Description |
|---|---|---|
| `status` | `"loading"` \| `"playing"` \| `"paused"` \| `"won"` \| `"lost"` | Gameplay phase |
| `playerId` | positive integer | Entity id of the player |
| `score` | integer >= 0 | Collected pickups |
| `remaining` | integer >= 0 | Uncollected pickups |
| `frame` | integer >= 0 | Fixed-step counter |
| `lastEvent` | frozen object or null | Last documented gameplay event summary |

## InputFrame (scripted input)

| Field | Type | Description |
|---|---|---|
| `frame` | integer >= 0 | Step index |
| `actions` | frozen string[] | `left`, `right`, `up`, `down`, `pause`, `restart` |

Held actions remain active until an explicit release frame or wrapper semantics documented in `contracts/controls.md`.

## DemoSceneDefinition (internal, public-API-built)

- One `Scene` with player entity (transform, renderable `SPRITE` or shape, physics body), obstacles (solid bodies), pickups (trigger bodies), and HUD screen-space renderables.
- Camera attached through public camera API with documented follow rule.
- Asset keys registered through the public asset API; fake capabilities supply payloads in tests.

## DemoConfig

| Field | Type | Default |
|---|---|---|
| `fixedDelta` | finite positive number | `1/60` |
| `playerSpeed` | finite > 0 | Documented constant |
| `worldBounds` | finite rectangle | Documented constant |
| `maxStepsPerFrame` | positive integer | Documented constant |

## Determinism Contract

Serialized state includes `status`, `score`, `remaining`, `frame`, entity ids ordered ascending, and render command tuples ordered by draw order. No timestamps, random values, or wall-clock fields are permitted.
