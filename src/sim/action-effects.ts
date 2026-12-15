import { grantXp } from './traits.ts';
import { territoryAt } from './world.ts';
import type { ActionInput, AgentState } from './world.ts';

const abilityFor: Partial<Record<ActionInput['type'], string>> = {
  gather: 'resourcefulness',
  build: 'craftsmanship',
  deposit: 'industry',
  advance_age: 'statecraft',
  say: 'rhetoric',
  remember: 'wisdom',
  discover: 'curiosity',
  set_goal: 'resolve',
  wander: 'exploration',
};

/** Roads leave the last reached territory unchanged, just as in a live era. */
export function refreshActorTerritory(agent: AgentState): void {
  agent.island = territoryAt(agent.pos) ?? agent.island;
}

/** This is the same evolution rule for browser and headless simulation. */
export function applyActionExperience(agent: AgentState, action: ActionInput, ok: boolean) {
  if (!ok) return null;
  const ability = action.type === 'train' ? action.data.ability : abilityFor[action.type];
  if (!ability) return null;
  const gain = grantXp(agent.traits ?? {}, ability, action.type === 'train' ? 2 : 1);
  agent.traits = gain.traits;
  return { ability, ...gain };
}
