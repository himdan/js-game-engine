# Controls Contract

| Action | Keyboard | Pointer/Touch | Behavior |
|---|---|---|---|
| Move left | ArrowLeft / A | Drag left half | Apply negative x velocity |
| Move right | ArrowRight / D | Drag right half | Apply positive x velocity |
| Move up | ArrowUp / W | Drag upper half | Apply negative y velocity |
| Move down | ArrowDown / S | Drag lower half | Apply positive y velocity |
| Pause | Escape / P | Pause button | Toggle paused state; simulation stops |
| Restart | R | Restart button | Reset scene and score deterministically |

## Rules

- Controls reset on window blur to prevent stuck input.
- Scripted tests use `InputFrame.actions` and may bypass pointer mapping entirely.
- Gameplay never reads raw DOM events directly; input flows through the public input API.
- Documented controls must match the example README section.
