import assert from 'node:assert/strict';
import test from 'node:test';
import { createMatch, readyState, lineup } from '../src/match.js';
import { createScene } from '../src/scene.js';

test('졸던 병아리가 화들짝 뛰었다가 다시 잠들고 왕관과 추첨 결과는 그대로다', () => {
  const view = createScene();
  const match = createMatch(() => .43);
  const fan = view.scene.getObjectByName('sleepy');
  for (const state of [readyState(lineup), match.sample(2.3), match.sample(8)]) {
    const result = state.time === 8 ? 2 : 0;
    view.pose(state, result);
    view.orbit(0);
    const sleep = fan.geometry;
    const start = fan.position.clone();
    const hat = view.hat.position.clone();
    const center = view.sleepyScreen.clone();
    assert.ok(center.x < -.8 && center.y > .4);
    view.orbit(.14);
    assert.ok(view.sleepyScreen.x > center.x);
    view.pose(state, result, .18);
    assert.notEqual(fan.geometry, sleep);
    assert.ok(fan.position.y > start.y + .4);
    assert.ok(view.hat.position.distanceTo(hat) < 1e-6);
    view.pose(state, result, 2);
    assert.equal(fan.geometry, sleep);
    assert.deepEqual(fan.position, start);
    assert.equal(fan.scale.y, 1);
  }
});

test('운동회 응원단은 경기장 바깥에서 왕관을 보고, 한 마리만 졸고 있다', () => {
  const view = createScene();
  const fans = view.scene.getObjectByName('bleachers').children;
  assert.equal(fans.length, 6);
  assert.equal(fans.filter(fan => fan.name === 'sleepy').length, 1);
  for (const fan of fans) assert.ok(Math.hypot(fan.position.x, fan.position.z) > 8);
  const state = readyState(lineup);
  view.pose({ ...state, pickup: null, holder: 0 });
  const left = fans.map(fan => fan.rotation.y);
  view.pose({ ...state, pickup: null, holder: 1 });
  fans.forEach((fan, i) => {
    if (fan.name === 'sleepy') assert.equal(fan.rotation.y, left[i]);
    else assert.ok(fan.rotation.y > left[i]);
  });
});

test('넘어지면 놀라서 뛰고 당첨 후에는 응원봉을 흔들다가 다시 시작하면 제자리로 돌아간다', () => {
  const view = createScene();
  const fans = view.scene.getObjectByName('bleachers').children;
  const awake = fans.filter(fan => fan.name !== 'sleepy');
  const sleepy = fans.find(fan => fan.name === 'sleepy');
  const match = createMatch(() => .43);
  view.pose(match.sample(0));
  const start = fans.map(fan => fan.position.y);
  const trip = Array.from({ length: 80 }, (_, i) => match.sample(i / 10).hit)
    .find(hit => hit?.type === 'trip');
  view.pose(match.sample(trip.at + .27));
  fans.forEach((fan, i) => {
    if (fan === sleepy) assert.equal(fan.position.y, start[i]);
    else assert.ok(fan.position.y > start[i] + .06);
  });
  view.pose(match.sample(8), 2);
  const sticks = awake.map(fan => fan.getObjectByName('baton'));
  const angles = sticks.map(stick => stick.rotation.z);
  view.pose(match.sample(8), 2.21);
  sticks.forEach((stick, i) => assert.notEqual(stick.rotation.z, angles[i]));
  assert.equal(sleepy.getObjectByName('baton'), undefined);
  view.pose(readyState(lineup));
  assert.deepEqual(fans.map(fan => fan.position.y), start);
});
