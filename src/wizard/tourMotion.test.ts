import { tour as rooms } from '../data/tour';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D } from 'three';
import { TourMotion, floorAt, smokeFront } from '../world/tourMotion';
import { pitch, rise } from '../world/stone';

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
test('Back from Developers or Registration only reveals the guide at his new mark', () => {
  const { m, wizard, frame } = tour();
  const contact = rooms.findIndex(room => room.id === 'contact');
  for (const id of ['developers', 'register']) {
    const from = rooms.findIndex(room => room.id === id);
    m.go(from, wizard, true);
    m.tick(0, wizard, .56, true);
    m.go(contact, wizard, false);
    assert.equal(m.roomHasGuide, false);
    let revealed = false;
    while (m.travel) {
      frame();
      if (!m.concealed && m.roomHasGuide) {
        assert.equal(wizard.position.y, contact * rise);
        if (m.smoke > 0) revealed = true;
      }
    }
    assert.ok(revealed);
    m.go(from, wizard, false);
    frame();
    assert.ok(m.roomHasGuide, 'the guide can still dissolve on departure');
    while (m.travel) frame();
    assert.equal(m.roomHasGuide, false);
  }
});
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

test('Smoke forms only for a room change', () => {
  const { m, wizard, frame } = tour();
  m.go(0, wizard, false);
  frame();
  assert.equal(m.smoke, 0);
});

test('The wizard remains grounded throughout both visible halves of the transition', () => {
  const { m, wizard, frame, go } = tour();
  go(2);
  m.go(1, wizard, false);
  const mark = wizard.position.clone();
  let crossing = 0;
  let rebuilding = false;
  let grounded = 0;
  const landing = wizard.position.clone();
  while (m.travel) {
    const previous = m.smoke;
    frame();
    if (m.smoke < previous) rebuilding = true;
    if (m.z > 6.35 - 2 * pitch && m.z < 6.35 - pitch) {
      crossing++;
      assert.equal(m.smoke, 1);
      assert(m.concealed);
    }
    if (m.travel) assert(m.smoke > 0 && m.gesture === 'idle');
    if (m.concealed) continue;
    if (!rebuilding) assert(wizard.position.equals(mark));
    else {
      if (!grounded) landing.copy(wizard.position);
      assert(wizard.position.equals(landing));
      grounded++;
    }
  }
  assert(crossing >= 60);
  assert(grounded >= 32); // The whole reconstruction stays on the landing mark.
  assert(!landing.equals(mark));
  assert.equal(m.smoke, 0);
  assert.equal(m.pose, 'beckon');
});

test('Reversing during dissolution, travel or reconstruction keeps the same smoke and position', () => {
  for (const frames of [14, 38, 59, 66, 111, 142, 154, 183, 203]) {
    const { m, wizard, frame } = tour();
    m.go(1, wizard, false);
    for (let i = 0; i < frames; i++) frame();
    const before = wizard.position.clone(),
      smoke = m.smoke;
    m.go(0, wizard, false);
    m.tick(0, wizard, 1.6, false);
    assert.equal(m.smoke, smoke);
    assert(wizard.position.distanceTo(before) < 1e-6);
    while (m.travel) frame();
    assert.equal(m.smoke, 0);
    assert.equal(wizard.position.y, 0);
    assert.notEqual(m.pose, 'beckon');
  }
});

test('The smoke sweeps evenly across the body in both directions', () => {
  const { m, wizard, frame } = tour();
  m.go(1, wizard, false);
  const sweeps = [0, 0];
  while (m.travel) {
    const before = smokeFront(m.smoke);
    frame();
    const after = smokeFront(m.smoke);
    if (after < 0 || after > 1.924) continue;
    const speed = (after - before) * 60;
    assert(Math.abs(speed) > 2.28 && Math.abs(speed) < 2.32);
    sweeps[Number(speed > 0)]++;
  }
  for (const frames of sweeps) assert(frames >= 49 && frames <= 51);
});


test('Room furnishings and labels settle with the wizard in either direction', () => {
  for (const hz of [30, 60, 120]) {
    const { m, wizard, frame } = tour(hz);
    for (const room of [1, 2, 1, 0]) {
      m.go(room, wizard, false);
      const phases = [m.panel];
      let seconds = 0;
      while (m.travel) {
        const previous = m.exhibit;
        frame();
        seconds += 1 / hz;
        if (m.panel !== phases.at(-1)) phases.push(m.panel);
        assert(Math.abs(m.exhibit - previous) < 2.5 / hz);
        if (m.smoke === 1) {
          assert.equal(m.exhibit, 0);
          assert.equal(m.panel, 'crossing');
        }
        if (m.panel === 'arriving') {
          assert(m.exhibit > 0);
          assert(!m.concealed);
          assert.equal(wizard.position.y, rise * room);
        }
      }
      assert.deepEqual(phases, ['leaving', 'crossing', 'arriving', 'settled']);
      assert(Math.abs(seconds - 3.45) < 1.01 / hz);
      assert.equal(m.exhibit, 1);
    }
  }
});
