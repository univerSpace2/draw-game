import assert from 'node:assert/strict';
import test from 'node:test';
import { createMatch, rosterFor, parseItems } from '../src/match.js';
import { createScene } from '../src/scene.js';

test('항목 입력은 빈 줄과 공백을 정리하고 2~8개의 서로 다른 이름을 받는다', () => {
  assert.deepEqual(parseItems('  하나 \r\n\n 둘, 셋 '), ['하나', '둘', '셋']);
  for (const bad of ['', '한 개', '둘, 둘 ', '1,2,3,4,5,6,7,8,9', '가'.repeat(13) + ', 나']) {
    assert.throws(() => parseItems(bad));
  }
});

test('인원별로 모든 항목이 당첨 가능하고 마지막까지 서로 다른 동물끼리 다툰다', () => {
  const view = createScene();
  for (let n = 2; n <= 8; n++) {
    const items = Array.from({ length: n }, (_, i) => '후보 ' + i);
    const roster = rosterFor(items);
    view.setRoster(roster);
    assert.deepEqual(view.players.map(p => p.label), items);
    assert.equal(new Set(view.players.map(p => p.model)).size, n);
    for (let winner = 0; winner < n; winner++) {
      const match = createMatch(() => (winner + .5) / n, roster);
      let previous = match.sample(0).holder;
      const changes = new Set();
      for (let frame = 0; frame <= 480; frame++) {
        const state = match.sample(frame / 60);
        assert.equal(state.positions.length, n);
        if (state.flight) {
          assert.notEqual(state.flight.from, state.flight.to);
          assert.equal(state.flight.from, previous);
          changes.add(state.flight.at);
        } else previous = state.holder;
      }
      assert.ok(changes.size >= 5);
      assert.equal(previous, winner);
      view.pose(match.sample(8), 2);
      assert.equal(view.players.find(p => p.holder).label, items[winner]);
    }
  }
});

test('당첨 후에도 승자와 패자들이 계속 움직이고 다음 경기에서 반응을 초기화한다', () => {
  const view = createScene();
  const match = createMatch();
  const result = match.sample(8);
  const positions = time => {
    view.pose(result, time);
    view.orbit(0);
    assert.equal(view.players[result.holder].reaction, 'dance');
    assert.deepEqual(new Set(view.players.map(p => p.reaction)), new Set(['dance', 'boo', 'cry', 'slump']));
    assert.ok(view.hatScreen.distanceTo(view.players[result.holder].head.clone().project(view.camera)) < .001);
    return view.players.map(({ model }) => [...model.position.toArray(), ...model.quaternion.toArray()]);
  };
  for (const time of [1, 7, 76]) {
    const before = positions(time);
    positions(time + .13).forEach((pose, i) => assert.notDeepEqual(pose, before[i]));
  }
  view.pose(match.sample(0));
  assert.ok(view.players.every(p => !p.reaction));
});
