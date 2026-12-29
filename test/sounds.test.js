import assert from 'node:assert/strict';
import test from 'node:test';
import { createMatch } from '../src/match.js';
import { createSounds, playEvents } from '../src/sounds.js';

test('주사율과 무관하게 획득, 충돌, 넘어짐은 한 번씩만 들리고 결과 화면에서는 반복되지 않는다', () => {
  const match = createMatch(() => .43);
  for (const fps of [30, 60, 144]) {
    const heard = [];
    const emit = name => heard.push(name);
    let before = match.sample(0);
    for (let i = 1; i <= 10 * fps; i++) {
      const state = match.sample(i / fps);
      playEvents(before, state, emit);
      playEvents(state, state, emit);
      before = state;
    }
    assert.equal(heard.filter(s => s === 'crown').length, 7);
    assert.ok(heard.filter(s => s === 'trip').length >= 1);
    assert.ok(heard.filter(s => s === 'bump').length >= 1);
    assert.ok(heard.length <= 15);
  }
});

test('처음에는 오디오 장치를 열지 않고, 다시 끄면 재생 중인 소리도 멈춘다', async () => {
  let opened = 0, played = 0, stopped = 0;
  class Context {
    constructor() { opened++; }
    currentTime = 0;
    resume() {}
    decodeAudioData(bytes) { return Promise.resolve(bytes); }
    createGain() { return { gain: {}, connect() {}, disconnect() {} }; }
    createBufferSource() {
      return {
        playbackRate: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {}, disconnect() {},
        start() { played++; },
        stop() { stopped++; },
      };
    }
  }
  const sounds = createSounds({ peep: 'AA==' }, Context);
  sounds.play('peep');
  assert.equal(opened, 0);
  await sounds.enable();
  sounds.play('peep');
  assert.equal(played, 1);
  sounds.mute();
  assert.equal(stopped, 1);
  sounds.play('peep');
  assert.equal(played, 1);
  await sounds.enable();
  assert.equal(opened, 1);
});
