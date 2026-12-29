import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CHUNKS,
  computeSlotFrame,
  computeSlotMargin,
  DEFAULT_COLOR,
  formatRgba,
  parseColor,
} from '../color.ts';

describe('parseColor', () => {
  it('parses 3-digit, 6-digit, and 8-digit hex colors', () => {
    assert.deepEqual(parseColor('#f80'), { r: 255, g: 136, b: 0 });
    assert.deepEqual(parseColor('#1a2b3c'), { r: 26, g: 43, b: 60 });
    assert.deepEqual(parseColor('#ffd70080'), { r: 255, g: 215, b: 0 });
  });

  it('parses rgb and rgba strings', () => {
    assert.deepEqual(parseColor('rgb(10, 20, 30)'), { r: 10, g: 20, b: 30 });
    assert.deepEqual(parseColor('rgba(300, 128, 0, 0.5)'), { r: 255, g: 128, b: 0 });
  });

  it('falls back to default on invalid strings', () => {
    assert.deepEqual(parseColor('not-a-color'), DEFAULT_COLOR);
  });

  it('formats rgba strings cleanly', () => {
    assert.equal(formatRgba({ r: 255, g: 215, b: 0 }, 0.5), 'rgba(255, 215, 0, 0.5)');
  });
});

describe('computeSlotMargin & computeSlotFrame', () => {
  it('computes zero-net-width margins for adjacent slots', () => {
    assert.equal(computeSlotMargin(0), '0 -3ch 0 0ch');
    assert.equal(computeSlotMargin(1), '0 -6ch 0 3ch');
    assert.equal(computeSlotMargin(2), '0 -9ch 0 6ch');
  });

  it('decreases alpha monotonically across space and time', () => {
    const start = computeSlotFrame(0);
    const mid = computeSlotFrame(0.5);

    assert.equal(start.length, CHUNKS);
    assert.equal(start[0].alpha, 0.65);
    for (let i = 1; i < start.length; i++) {
      assert.ok(start[i].alpha < start[i - 1].alpha);
    }

    assert.ok(mid[0].alpha < start[0].alpha);
    assert.deepEqual(computeSlotFrame(1), []);
  });
});
