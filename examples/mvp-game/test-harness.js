import { createMvpGame, runScript, serializeRun } from './game.js';

export async function runHeadless({ engineConfig, engineDeps, capabilities, script = [], steps = 0, config = {} }) {
  const game = await createMvpGame({ engineConfig, engineDeps, capabilities, config });
  const state = runScript(game, script, steps);
  return { game, state, serialized: serializeRun(state) };
}

export { createMvpGame, runScript, serializeRun };
