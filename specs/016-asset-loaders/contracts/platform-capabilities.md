# Platform Capability Contract

Capabilities are plain functions supplied by the host at construction or via `setCapabilities`. Core defines only their names and call signatures.

| Capability | Purpose | Result |
|---|---|---|
| `image.decode` | Resolve image source to an opaque image payload | Payload object or rejected reason |
| `text.read` | Read JSON/text source as a string | String or rejected reason |
| `audio.resolve` | Resolve audio descriptor to a host resource reference | Opaque reference or rejected reason |

## Rules

- Capability names are trimmed non-empty strings; missing capability yields `CAPABILITY_UNAVAILABLE`.
- Adapters declare required capabilities; undeclared calls are rejected.
- Capability results are stored as opaque payloads; core does not inspect browser objects.
- Hosts may substitute fakes in tests; no global state is used.
- Core must contain no direct `fetch`, `XMLHttpRequest`, `Image`, `Audio`, `document`, or `window` references.
