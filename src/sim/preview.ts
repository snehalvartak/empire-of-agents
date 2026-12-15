import { nextIdFor, seedObjects, STARTING_VILLAGERS, step } from './world';
import type { ActionInput, WorldSnapshot } from './world';

const chapter: Array<[number, ActionInput]> = [
  [0, { type: 'say', data: { message: 'Before nightfall, let’s put a roof over our heads.' } }],
  [1, { type: 'gather_nearest', data: {} }],
  [0, { type: 'gather_nearest', data: {} }],
  [1, { type: 'goto', data: { x: 7, y: 6 } }],
  [0, { type: 'goto', data: { x: 6, y: 7 } }],
  [1, { type: 'deposit', data: {} }],
  [0, { type: 'deposit', data: {} }],
  [1, { type: 'goto', data: { x: 8, y: 7 } }],
  [1, { type: 'build', data: { structure: 'house' } }],
  [0, { type: 'say', data: { message: 'The first house! Tomorrow, we explore.' } }],
];

export function previewFrames() {
  const objects = seedObjects();
  const world: WorldSnapshot = {
    tick: 0, objects, nextId: nextIdFor(objects),
    civ: { age: 1, wood: 1, food: 0, gold: 0, stone: 0 },
    agents: STARTING_VILLAGERS.map((v, i) => ({
      ...v, id: 'preview-' + i, island: v.territory, pos: { ...v.pos },
      model: 'scripted', mood: 'curious', status: 'idle', inventory: [], hunger: 0, energy: 100,
    })),
  };
  const capture = (line: string, ok = true) => ({
    snapshot: JSON.parse(JSON.stringify(world)) as WorldSnapshot, line, ok,
  });
  return [capture('Alder and Bramble arrive on Founding Island.'), ...chapter.map(([i, action]) => {
    world.tick += 1;
    const result = step(world, world.agents[i].id, action);
    return capture(result.events[0]?.message ?? result.message, result.ok);
  })];
}
