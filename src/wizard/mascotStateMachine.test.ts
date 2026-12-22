import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DWELL_THRESHOLD_MS,
  FLY_DURATION_MS,
  LAND_DURATION_MS,
  MOUNT_DURATION_MS,
  SLEEP_THRESHOLD_MS,
  computeSafeAnchor,
  createInitialMascotContext,
  mascotReducer,
} from './mascotStateMachine';

test('mascot flies on broomstick to safe edge when entering a new section', () => {
  let ctx = createInitialMascotContext('great-hall');
  ctx = mascotReducer(ctx, { type: 'SECTION_ENTER', section: 'library', viewportWidth: 1440 });
  assert.equal(ctx.state, 'mounting');
  assert.equal(ctx.activeSection, 'library');

  ctx = mascotReducer(ctx, { type: 'TICK', dtMs: MOUNT_DURATION_MS + 10 });
  assert.equal(ctx.state, 'flying');

  ctx = mascotReducer(ctx, { type: 'TICK', dtMs: FLY_DURATION_MS + 10 });
  assert.equal(ctx.state, 'landing');

  ctx = mascotReducer(ctx, { type: 'TICK', dtMs: LAND_DURATION_MS + 10 });
  assert.equal(ctx.state, 'pointing');
  assert.ok(ctx.whisper && ctx.whisper.includes('Library'));
});

test('mascot recognizes returning to a previously visited section', () => {
  let ctx = createInitialMascotContext('great-hall');
  ctx = mascotReducer(ctx, { type: 'SECTION_ENTER', section: 'library', viewportWidth: 1440 });
  ctx = mascotReducer(ctx, { type: 'SECTION_ENTER', section: 'great-hall', viewportWidth: 1440 });
  assert.ok(ctx.whisper && ctx.whisper.toLowerCase().includes('back'));
});

test('mascot struggles during rapid scroll and sleeps after long inactivity', () => {
  let ctx = createInitialMascotContext('library');
  ctx = mascotReducer(ctx, { type: 'RAPID_SCROLL', section: 'arena', viewportWidth: 1440 });
  assert.equal(ctx.state, 'struggling_scroll');

  ctx = mascotReducer(ctx, { type: 'TICK', dtMs: 1200 });
  assert.equal(ctx.state, 'landing');

  ctx = mascotReducer(ctx, { type: 'TICK', dtMs: 600 });
  ctx = mascotReducer(ctx, { type: 'TICK', dtMs: 6000 });
  ctx = mascotReducer(ctx, { type: 'TICK', dtMs: SLEEP_THRESHOLD_MS + 100 });
  assert.equal(ctx.state, 'sleeping');

  ctx = mascotReducer(ctx, { type: 'USER_ACTIVITY' });
  assert.equal(ctx.state, 'surprised');
});

test('mascot reacts to clicks, register hover, and dwell', () => {
  let ctx = createInitialMascotContext('arena');
  ctx = mascotReducer(ctx, { type: 'TICK', dtMs: 3000 });
  assert.equal(ctx.state, 'idle');

  ctx = mascotReducer(ctx, { type: 'TICK', dtMs: DWELL_THRESHOLD_MS + 100 });
  assert.equal(ctx.state, 'guiding');

  ctx = mascotReducer(ctx, { type: 'HOVER_REGISTER', nowMs: 4000 });
  assert.equal(ctx.state, 'encouraging_register');

  ctx = mascotReducer(ctx, { type: 'MASCOT_CLICK', nowMs: 6000 });
  assert.equal(ctx.clickCount, 1);
  assert.ok(ctx.whisper);
});

test('mascot safe anchor keeps character framed inside viewport corners', () => {
  const desktop = computeSafeAnchor('library', 1440);
  assert.ok(Math.abs(desktop.x) <= 0.85);
  assert.ok(desktop.y <= -0.6);
  const mobile = computeSafeAnchor('arena', 390);
  assert.ok(mobile.y <= -0.65);
});
