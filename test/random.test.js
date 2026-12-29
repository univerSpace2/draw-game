import assert from 'node:assert/strict';
import test from 'node:test';
import { secureRandom, randomIndex } from '../src/random.js';
import { createMatch, rosterFor } from '../src/match.js';

function source(...values) {
  return {
    getRandomValues(words) {
      assert.ok(words instanceof Uint32Array);
      words.set(values);
      return words;
    },
  };
}

test('2~8개 항목에 같은 크기의 난수 구간을 배정하고 남는 값은 다시 뽑는다', () => {
  const range = 2 ** 32;
  for (let n = 2; n <= 8; n++) {
    const size = Math.floor(range / n);
    for (let i = 0; i < n; i++) {
      const next = secureRandom(source(i * size, (i + 1) * size - 1));
      assert.equal(randomIndex(next, n), i);
      assert.equal(randomIndex(next, n), i);
    }
    if (range % n) {
      const next = secureRandom(source(n * size, range - 1, size, 0));
      assert.equal(randomIndex(next, n), 1);
      assert.equal(randomIndex(next, n), 0);
    }
  }
});

test('난수 한 묶음을 모두 버려야 할 때도 다음 묶음에서 다시 뽑는다', () => {
  let calls = 0;
  const next = secureRandom({
    getRandomValues(words) {
      return words.fill(++calls === 1 ? 0xffffffff : 0x80000000);
    },
  });
  assert.equal(randomIndex(next, 7), 3);
  assert.equal(calls, 2);
});

test('기본 추첨은 매번 Web Crypto를 사용하고 사용할 수 없을 때 임의로 당첨자를 만들지 않는다', t => {
  const roster = rosterFor(['가', '나', '다']);
  let round = 0;
  t.mock.method(globalThis.crypto, 'getRandomValues', words => {
    words.fill(0);
    words.set([0xffffffff, round++ === 0 ? 0xb0000000 : 0x60000000, 0]);
    return words;
  });
  const first = createMatch(undefined, roster);
  assert.equal(first.sample(.75).holder, 0);
  assert.equal(first.sample(8).holder, 2);
  assert.equal(createMatch(undefined, roster).sample(8).holder, 1);
  assert.throws(() => createMatch(secureRandom(null), roster));
});
