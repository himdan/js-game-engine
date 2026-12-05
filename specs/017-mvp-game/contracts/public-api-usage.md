# Public API Usage Contract

## Allowed imports

The example may import only documented symbols from the package entry point:

- `Engine`, lifecycle/config types
- `Scene`/scene manager public APIs
- `Entity`/`EntityManager` and public component APIs
- `Transform`
- Input manager/action-mapping APIs
- Camera manager/camera types
- Asset manager/loader public APIs
- Physics manager/body/query APIs
- `RenderManager`, renderable types, render enums
- Event manager/types (optional observation)

## Forbidden

- Deep imports into `src/*` internal modules
- Test helpers or fakes in browser code
- Direct Canvas/DOM drawing in game rules outside documented renderer/UI surfaces
- Network/DOM APIs inside deterministic game logic; those belong to capability adapters

## Verification

An import-boundary test parses example imports and asserts each resolves to an exported symbol from `src/index.js`. No core source file may be modified to satisfy the example.
