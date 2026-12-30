import { tour as rooms } from '../data/tour';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D } from 'three';
import { TourMotion, floorAt, dustFormed } from '../world/tourMotion';
import { rise } from '../world/stone';

function tour(hz = 60) {
  const m = new TourMotion(),
    wizard = new Object3D();
  const frame = () => m.tick(1 / hz, wizard, 1.6, false);
  function go(room: number) {
    m.go(room, wizard, false);
    let finished = 0;
    for (let i = 0; i < hz * 5 && m.travel; i++) {
      const z = wizard.position.z,
        angle = wizard.quaternion.clone();
      if (frame()) finished++;
      assert(wizard.position.y >= floorAt(wizard.position.z) - 1e-6);
      assert(angle.angleTo(wizard.quaternion) < 0.25);
      if (m.travel) {
        assert(['fly', 'land'].includes(m.pose));
        if (m.state === 'MOVING_DOWN') assert(wizard.position.z <= z);
        if (m.state === 'MOVING_UP') assert(wizard.position.z >= z);
      }
    }
    assert.equal(finished, 1);
    assert.equal(wizard.position.y, room * rise);
    assert.equal(m.lift, 0);
  }
  m.go(0, wizard, true);
  m.tick(0, wizard, 1.6, true);
  return { m, wizard, frame, go };
}
for (const hz of [30, 60, 120])
  test(
    'Room anchors, stair clearance and one-shot gestures at ' + hz + ' Hz',
    () => {
      const { m, go, frame } = tour(hz);
      for (let i = 1; i < rooms.length; i++) {
        go(i);
        assert.equal(m.state, 'IDLE');
      }
      for (let i = rooms.length - 2; i >= 0; i--) {
        go(i);
        assert.equal(m.pose, i ? 'beckon' : 'wave');
        for (let j = 0; j < hz * 4; j++) frame();
        assert.equal(m.pose, 'idle');
      }
    },
  );
test('Interrupted flight starts from the displayed world transform and cancels queued actions', () => {
  const { m, wizard, frame, go } = tour();
  go(3);
  m.go(1, wizard, false);
  for (let j = 0; j < 60; j++) frame();
  m.interact('dance');
  const pos = wizard.position.clone();
  m.go(4, wizard, false);
  m.tick(0, wizard, 1.6, false);
  assert(pos.distanceTo(wizard.position) < 1e-6);
  while (m.travel) frame();
  assert.equal(m.pose, 'idle');
  m.go(5, wizard, false);
  m.interact('cast');
  while (m.travel) frame();
  assert.equal(m.pose, 'cast');
});
test('Reduced motion jumps directly to a stable grounded pose', () => {
  const { m, wizard } = tour();
  for (const i of [5, 1, 0]) {
    m.go(i, wizard, true);
    assert(m.tick(0, wizard, 0.46, true));
    assert.equal(m.state, 'IDLE');
    assert.equal(wizard.position.y, i * rise);
  }
});

test('Dust forms only for a room change', () => {
  const { m, wizard, frame } = tour();
  m.go(0, wizard, false);
  frame();
  assert.equal(m.dust, 0);
});

test('The wizard remains grounded throughout both visible halves of the transition', () => {
  const { m, wizard, frame, go } = tour();
  go(2);
  m.go(1, wizard, false);
  const mark = wizard.position.clone();
  let cruise = 0;
  let rebuilding = false;
  let grounded = 0;
  const landing = wizard.position.clone();
  while (m.travel) {
    const previous = m.dust;
    frame();
    if (m.dust < previous) rebuilding = true;
    if (m.dust === 1) cruise++;
    if (m.travel) assert(m.dust > 0 && m.gesture === 'idle');
    if (m.dust >= dustFormed) continue;
    assert.equal(m.lift, 0);
    if (!rebuilding) assert(wizard.position.equals(mark));
    else {
      if (!grounded) landing.copy(wizard.position);
      assert(wizard.position.equals(landing));
      grounded++;
    }
  }
  assert(cruise >= 60);
  assert(grounded >= 36);
  assert(!landing.equals(mark));
  assert.equal(m.dust, 0);
  assert.equal(m.pose, 'beckon');
});

test('Reversing during dissolution, travel or reconstruction keeps the same dust and position', () => {
  for (const frames of [14, 38, 52, 78, 123, 139, 162, 183]) {
    const { m, wizard, frame } = tour();
    m.go(1, wizard, false);
    for (let i = 0; i < frames; i++) frame();
    const before = wizard.position.clone(),
      dust = m.dust,
      flow = m.flow;
    m.go(0, wizard, false);
    m.tick(0, wizard, 1.6, false);
    assert.equal(m.dust, dust);
    assert.equal(m.flow, flow);
    assert(wizard.position.distanceTo(before) < 1e-6);
    while (m.travel) frame();
    assert.equal(m.dust, 0);
    assert.equal(wizard.position.y, 0);
    assert.notEqual(m.pose, 'beckon');
  }
});
