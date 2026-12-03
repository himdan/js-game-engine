# Engine Integration Contract: Physics Response

No public engine integration changes required.

## Unchanged contracts

- `Engine.attachPhysics(manager)` behavior unchanged: once while CREATED, read-only `engine.physics`.
- Lifecycle mapping unchanged: initialize→attach, start/resume/visible→resume, pause/stop/hidden→suspend, dispose→dispose.
- Disposal order unchanged: scenes → entities → transforms → cameras → assets → physics → renderer → input.
- `engine.info` unchanged.
- No game-loop hook, no renderer/DOM/network/wall-clock coupling.

## Compatibility

Physics response is internal to physics step behavior and collider metadata. Engines with or without physics manager retain existing observable lifecycle behavior.