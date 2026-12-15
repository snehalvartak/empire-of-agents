import { describe, expect, it } from 'vitest';
import { previewFrames } from '../preview';

describe('offline chapter', () => {
  it('runs each turn in the real world engine and completes the house', () => {
    const frames = previewFrames();
    expect(frames.every((f) => f.ok)).toBe(true);
    expect(frames[0].snapshot.objects.some((o) => o.kind === 'house')).toBe(false);
    expect(frames[frames.length - 1].snapshot.objects.some((o) => o.kind === 'house')).toBe(true);
    expect(frames[frames.length - 1].snapshot.civ.wood).toBe(0);
    expect(frames.map((f) => f.snapshot.tick)).toEqual(frames.map((_, i) => i));
  });

  it('can be replayed without altering the opening snapshot', () => {
    expect(previewFrames()).toEqual(previewFrames());
    expect(previewFrames()[0].snapshot.agents.every((a) => a.inventory.length === 0)).toBe(true);
  });
});
