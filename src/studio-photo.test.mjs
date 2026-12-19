import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clampRotation, MAX_PITCH, MAX_YAW, recolor } from './studio-photo.ts';

test('Studio recolor preserves alpha and source pixels while shading around the chosen color', () => {
  const pixels = [7, 8, 9, 0, 25, 25, 25, 112, 50, 50, 50, 255, 80, 80, 80, 255];
  const source = new Uint8ClampedArray(pixels);
  const result = new Uint8ClampedArray(source.length);
  recolor(source, result, [36, 60, 88], 50);
  assert.deepEqual([...source], pixels);
  assert.deepEqual([...result], [7, 8, 9, 0, 18, 30, 44, 112, 36, 60, 88, 255, 68, 89, 112, 255]);
});

test('Studio rotation clamps yaw and pitch to safe angles so the mockup stays undistorted', () => {
  assert.deepEqual(clampRotation(0, 0), { yaw: 0, pitch: 0 });
  assert.deepEqual(clampRotation(-0, -0), { yaw: 0, pitch: 0 });
  assert.deepEqual(clampRotation(120, -45), { yaw: MAX_YAW, pitch: -MAX_PITCH });
  assert.deepEqual(clampRotation(-90, 30), { yaw: -MAX_YAW, pitch: MAX_PITCH });
  assert.deepEqual(clampRotation(15.26, -4.14), { yaw: 15.3, pitch: -4.1 });
});
