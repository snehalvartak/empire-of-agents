import { describe, expect, it } from 'vitest';
import type { WorldSnapshot } from '../world.ts';
import { findObject, step } from '../world.ts';
import { mkAgent, mkSnapshot } from './fixtures.ts';
/**
 * Villagers echo the observation's display labels back as object ids — the live chronicle
 * showed Bramble pick_up "cube#res_99" for many turns in a row. The world must resolve the
 * id in every form the villager was shown: bare, kind#id label, and the id as the last word.
 */

const solo = (x: number, y: number, inventory: string[] = []) =>
  mkSnapshot([mkAgent('a', 'Alder', x, y, inventory)]);

const cubeAt = (snap: WorldSnapshot, x: number, y: number) => {
  snap.objects.push({ id: 'res_99', territory: 'forest', pos: { x, y }, kind: 'cube' });
  return snap;
};

describe('object id resolution — the forms villagers actually send', () => {
  it('resolves the bare id, the kind#id label and the id as the last word', () => {
    const snap = cubeAt(solo(5, 5), 5, 6);
    expect(findObject(snap, 'res_99')?.id).toBe('res_99');
    expect(findObject(snap, 'cube#res_99')?.id).toBe('res_99');
    expect(findObject(snap, 'strange cube res_99')?.id).toBe('res_99');
    expect(findObject(snap, 'cube #res_99')?.id).toBe('res_99');
  });

  it('an empty or unknown id resolves to nothing', () => {
    const snap = cubeAt(solo(5, 5), 5, 6);
    expect(findObject(snap, '')).toBeUndefined();
    expect(findObject(snap, '  ')).toBeUndefined();
    expect(findObject(snap, 'res_404')).toBeUndefined();
    expect(findObject(snap, 'cube#res_404')).toBeUndefined();
  });

  it('pick_up succeeds when the villager sends the label form the observation printed', () => {
    const snap = cubeAt(solo(5, 5), 5, 6);
    const result = step(snap, 'a', { type: 'pick_up', data: { object_id: 'cube#res_99' } });
    expect(result.ok).toBe(true);
    expect(snap.objects.some((o) => o.id === 'res_99')).toBe(false);
    expect(snap.agents[0].inventory).toContain('cube');
  });

  it('gather resolves the label form too (the observation prints tree#res_0 the same way)', () => {
    const snap = mkSnapshot([mkAgent('a', 'Alder', 5, 5)]);
    const tree = snap.objects.find((o) => o.kind === 'tree')!;
    snap.agents[0].pos = { x: tree.pos.x, y: tree.pos.y + 1 };
    const label = `tree#${tree.id}`;
    const result = step(snap, 'a', { type: 'gather', data: { object_id: label } });
    expect(result.ok).toBe(true);
    expect(snap.agents[0].inventory).toContain('wood');
  });

  it('a resolved id that names a different kind still fails with its own message', () => {
    const snap = cubeAt(solo(5, 5), 5, 6);
    const result = step(snap, 'a', { type: 'gather', data: { object_id: 'cube#res_99' } });
    expect(result.ok).toBe(false);
    expect(result.message).toContain('not a resource to gather');
  });
});
