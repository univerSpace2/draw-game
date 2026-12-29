import assert from 'node:assert/strict';
import test from 'node:test';
import { DURATION, lineup, createMatch, rosterFor } from '../src/match.js';
import { createScene } from '../src/scene.js';

function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

test('8초 뒤에는 첫 난수로 뽑힌 동물이 반드시 왕관을 쓴다', () => {
  assert.equal(DURATION, 8);
  for (let winner = 0; winner < lineup.length; winner++) {
    const next = random(winner);
    let first = true;
    const match = createMatch(() => first ? (first = false, (winner + .5) / lineup.length) : next());
    const last = match.sample(8);
    assert.equal(last.holder, winner);
    assert.equal(last.flight, null);
    assert.deepEqual(match.sample(9), last);
    assert.deepEqual(match.sample(-1), match.sample(0));
  }
});

test('시작 시 왕관은 중앙 바닥에 있고 첫 획득자와 당첨자는 별도로 뽑힌다', () => {
  const view = createScene();
  for (let n = 2; n <= 8; n++) {
    const roster = rosterFor(lineup.slice(0, n).map(([, name]) => name));
    view.setRoster(roster);
    for (let first = 0; first < n; first++) {
      const draws = [0, (first + .5) / n];
      const match = createMatch(() => draws.shift() ?? .36, roster);
      const start = match.sample(0);
      assert.equal(start.holder, null);
      assert.ok(start.positions.every(p => Math.hypot(p.x, p.z) > 3));
      view.pose(start);
      assert.ok(view.hat.position.length() < .05);
      const rush = match.sample(.45);
      assert.ok(rush.positions.every((p, i) =>
        Math.hypot(p.x, p.z) < Math.hypot(start.positions[i].x, start.positions[i].z)));
      assert.ok(Math.hypot(rush.positions[first].x, rush.positions[first].z) < 1.55);
      const pickup = match.sample(.6);
      assert.equal(pickup.holder, null);
      assert.equal(pickup.pickup.to, first);
      view.pose(pickup);
      assert.ok(view.hat.position.y > .5);
      assert.equal(match.sample(.85).holder, first);
      assert.equal(match.sample(8).holder, 0);
    }
  }
});

test('넘어질 때는 혼자 왕관을 놓치고, 그 외에는 근접한 두 동물이 맞붙는다', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const match = createMatch(random(seed));
    let previous = match.sample(0);
    const moved = Array(lineup.length).fill(0);
    let changes = 0;
    for (let frame = 1; frame <= 8 * 60; frame++) {
      const state = match.sample(frame / 60);
      state.positions.forEach(({ x, z }, i) => {
        assert.ok(Math.hypot(x, z) <= 6.05, '경기장 이탈');
        const before = previous.positions[i];
        const distance = Math.hypot(x - before.x, z - before.z);
        assert.ok(distance < .44, '순간 이동');
        moved[i] += distance;
      });
      if (state.flight && !previous.flight) {
        const { from, to, opponent, type } = state.flight;
        const a = state.positions[from], b = state.positions[opponent ?? to];
        assert.equal(previous.holder, from);
        assert.notEqual(from, to);
        const distance = Math.hypot(a.x - b.x, a.z - b.z);
        if (type === 'trip') {
          assert.equal(opponent, null);
          assert.ok(distance > 2.8);
        } else {
          assert.ok(distance < 1.7);
        }
      }
      if (state.flight) {
        assert.equal(state.holder, null);
        assert.ok(state.flight.progress >= 0 && state.flight.progress < 1);
      } else if (previous.flight) {
        assert.equal(state.holder, previous.flight.to);
        changes++;
      } else if (previous.pickup && !state.pickup) {
        assert.equal(state.holder, previous.pickup.to);
      } else assert.equal(state.holder, previous.holder);
      previous = state;
    }
    assert.ok(changes >= 5);
    assert.ok(moved.every(distance => distance > 5));
    assert.deepEqual(match.sample(3.123), createMatch(random(seed)).sample(3.123));
  }
});

test('3D 장면에서도 왕관은 하나이고 착지한 동물과 당첨 표시가 일치한다', () => {
  const view = createScene();
  const match = createMatch(random(72));
  for (let tick = 0; tick <= 480; tick++) {
    const state = match.sample(tick / 60);
    view.pose(state);
    view.orbit(.14 * Math.sin(state.time));
    const holders = view.players.filter(player => player.holder);
    assert.equal(holders.length, state.flight || state.pickup ? 0 : 1);
    assert.ok(Math.abs(view.hatScreen.x) < .96 && Math.abs(view.hatScreen.y) < .95);
    if (state.flight || state.pickup) continue;
    assert.equal(holders[0].label, lineup[state.holder][1]);
    const head = holders[0].head.clone().project(view.camera);
    assert.ok(view.hatScreen.distanceTo(head) < .001);
  }
});

test('기본 몸싸움과 별개의 소동을 구분하고 종료와 재시작 때 효과가 사라진다', () => {
  const match = createMatch(random(107));
  const view = createScene();
  function faces(time) {
    view.pose(match.sample(time));
    return view.players.map(player => player.expression);
  }
  const neutral = Array(lineup.length).fill('neutral');
  const hits = new Set();
  for (let i = 0; i < 8 * 60; i++) {
    const { hit } = match.sample(i / 60);
    if (hit) hits.add(hit);
  }
  assert.equal(hits.size, 6);
  const tackles = [...hits].filter(event => event.type === 'steal');
  assert.ok(tackles.length > 0);
  for (const { from, to, at } of tackles) {
    for (const [offset, defender, challenger] of [
      [-.22, 'panic', 'angry'], [.05, 'squeeze', 'squeeze'], [.21, 'dizzy', 'happy'],
    ]) {
      const expected = [...neutral];
      expected[from] = defender;
      expected[to] = challenger;
      const { duel, scuffle } = match.sample(at + offset);
      assert.equal(duel.from, from);
      faces(at + offset).forEach((face, i) => {
        if (i !== scuffle?.a && i !== scuffle?.b) assert.equal(face, expected[i]);
      });
    }
  }
  const final = [...neutral];
  final[match.sample(8).holder] = 'happy';
  assert.deepEqual(faces(8), final);
  assert.equal(match.sample(8).duel, null);
  assert.equal(match.sample(8).scuffle, null);
  assert.deepEqual(faces(0), neutral);
  assert.equal(match.sample(0).duel, null);
  assert.equal(match.sample(0).scuffle, null);
});

test('쫓아가는 동물끼리만 가까운 거리에서 다투고 마지막 역전은 방해하지 않는다', () => {
  for (let n = 2; n <= 8; n++) {
    const roster = rosterFor(lineup.slice(0, n).map(([, name]) => name));
    const seen = new Set();
    for (let seed = 1; seed <= 12; seed++) {
      const match = createMatch(random(seed * 11863411), roster);
      const events = new Set();
      for (let tick = 0; tick <= 480; tick++) {
        const { holder, duel, scuffle, time } = match.sample(tick / 60);
        if (!scuffle) continue;
        const { a, b, at, type } = scuffle;
        assert.ok(time < 6.4 && holder !== null);
        assert.notEqual(a, b);
        for (const i of [a, b]) {
          assert.notEqual(i, holder);
          assert.notEqual(i, duel?.from);
          assert.notEqual(i, duel?.opponent);
          assert.notEqual(i, duel?.to);
        }
        if (!events.has(at)) {
          const p = match.sample(at).positions;
          assert.ok(Math.hypot(p[a].x - p[b].x, p[a].z - p[b].z) < 2.7);
          events.add(at);
          seen.add(type);
        }
      }
      assert.ok(events.size <= 2);
      if (n === 8) assert.ok(events.size >= 1);
      if (n === 2) assert.equal(events.size, 0);
    }
    if (n >= 3) assert.deepEqual(seen, new Set(['shove', 'tangle']));
  }
});

test('밀린 동물은 튕기고 발을 건 동물도 뒤따라 넘어졌다가 달리기로 복귀한다', () => {
  const view = createScene();
  const tested = new Set();
  for (let seed = 1; seed <= 10 && tested.size < 2; seed++) {
    const match = createMatch(random(seed * 11863411));
    for (let tick = 0; tick < 390; tick++) {
      const event = match.sample(tick / 60).scuffle;
      if (!event || tested.has(event.type)) continue;
      const { a, b, at, type } = event;
      const first = view.players[a], second = view.players[b];
      view.pose(match.sample(at));
      assert.ok(first.model.position.distanceTo(second.model.position) < 1.7);
      view.pose(match.sample(at + .15));
      if (type === 'shove') {
        assert.equal(first.expression, 'smug');
        assert.ok(second.model.position.y > 1.12);
        assert.ok(Math.abs(second.model.rotation.z) > .55);
      } else {
        for (const player of [first, second]) {
          assert.ok(Math.abs(player.model.rotation.z) > 1);
          assert.ok(player.model.position.y < .8);
        }
      }
      view.pose(match.sample(0));
      for (const player of [first, second]) {
        assert.equal(player.expression, 'neutral');
        assert.ok(Math.abs(player.model.rotation.z) < .2);
      }
      tested.add(type);
    }
  }
  assert.equal(tested.size, 2);
});

test('2~8개 항목 모두 넘어짐, 정면충돌, 점프, 몸싸움이 다른 순서로 나온다', () => {
  const orders = new Set();
  const view = createScene();
  for (let n = 2; n <= 8; n++) {
    const roster = rosterFor(lineup.slice(0, n).map(([, name]) => name));
    view.setRoster(roster);
    for (let seed = 1; seed <= 10; seed++) {
      const match = createMatch(random(seed * 1234567), roster);
      const events = new Set();
      for (let frame = 0; frame <= 480; frame++) {
        const hit = match.sample(frame / 60).hit;
        if (hit) events.add(hit);
      }
      const order = [...events].map(e => e.type);
      orders.add(order.join(','));
      assert.deepEqual(new Set(order), new Set(['steal', 'trip', 'crash', 'leap']));
      for (const e of events) {
        const sample = dt => {
          const state = match.sample(e.at + dt);
          view.pose(state);
          return state;
        };
        if (e.type === 'trip') {
          sample(.19);
          assert.ok(view.players[e.from].model.rotation.x > 1, '앞으로 넘어져야 한다');
          assert.equal(sample(.44).holder, null);
          assert.ok(view.hat.position.y < .04 && view.halo.visible, '왕관이 바닥에 남아야 한다');
          assert.ok(Math.hypot(view.hat.position.x - e.x, view.hat.position.z - e.z) < 1);
          sample(.59);
          assert.ok(view.hat.position.y > .4, '떨어진 왕관을 다시 집어야 한다');
        } else if (e.type === 'crash') {
          const { positions } = sample(.2);
          const a = positions[e.from], b = positions[e.opponent];
          assert.ok(Math.abs(a.x - b.x) > 2.2, '양쪽으로 튕겨 나가야 한다');
          assert.equal(view.players[e.opponent].expression, 'dizzy');
          assert.equal(e.opponent === e.to, n === 2);
        } else if (e.type === 'leap') {
          sample(-.06);
          assert.ok(view.players[e.to].model.position.y > 1.42);
        }
        assert.equal(sample(e.duration + .01).holder, e.to);
      }
    }
  }
  assert.ok(orders.size > 5);
});

test('떨어진 왕관을 쫓을 때 다른 동물을 관통하거나 경기장 가장자리를 벗어나지 않는다', () => {
  for (const [size, seed] of [[3, 98], [4, 23], [5, 71], [6, 1], [7, 92], [8, 42], [8, 57]]) {
    const roster = rosterFor(lineup.slice(0, size).map(([, name]) => name));
    const match = createMatch(random(seed * 11863411), roster);
    for (let tick = 0; tick <= 480; tick++) {
      const { positions } = match.sample(tick / 60);
      positions.forEach(({ x, z }, i) => {
        assert.ok(Math.hypot(x, z) <= 6.001);
        for (let j = 0; j < i; j++) {
          assert.ok(Math.hypot(x - positions[j].x, z - positions[j].z) > 1);
        }
      });
    }
  }
});
