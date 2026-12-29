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
    assert.ok(heard.includes('leap'));
    assert.equal(heard.filter(s => s === 'gasp').length, heard.filter(s => s === 'trip').length);
    assert.ok(heard.length <= 17);
  }
});

test('처음에는 오디오 장치를 열지 않고, 다시 끄면 재생 중인 소리도 멈춘다', async () => {
  const { sounds, played, opened } = audioFixture();
  sounds.play('peep');
  assert.equal(opened(), 0);
  await sounds.enable();
  sounds.play('peep');
  assert.equal(played.length, 1);
  sounds.mute();
  assert.ok(played[0].node.stopped);
  sounds.play('peep');
  assert.equal(played.length, 1);
  await sounds.enable();
  assert.equal(opened(), 1);
});

function audioFixture() {
  const played = [];
  let contexts = 0;
  const bank = (...names) => Object.fromEntries(names.map(name => [name, btoa(name)]));
  class Context {
    constructor() { contexts++; }
    currentTime = 0;
    resume() {}
    decodeAudioData(bytes) { return { id: new TextDecoder().decode(bytes), duration: 8 }; }
    createGain() {
      return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} },
        connect() {}, disconnect() {} };
    }
    createBufferSource() {
      return {
        playbackRate: { setValueAtTime() {} }, connect() {}, disconnect() {},
        start(time, offset) { played.push({ id: this.buffer.id, time, offset, node: this }); },
        stop() { this.stopped = true; },
      };
    }
  }
  const sounds = createSounds({
    effects: bank('peep', 'start', 'finish', 'cheer'),
    music: bank('parade', 'chase'),
  }, Context);
  return { played, sounds, opened: () => contexts };
}

test('시작과 종료 신호 뒤에 응원단이 한 번 환호하고 다시 뽑을 때 이전 환호가 멈춘다', async () => {
  const { played, sounds } = audioFixture();
  sounds.begin();
  sounds.finish();
  assert.equal(played.length, 0);
  await sounds.enable('effects');
  sounds.begin();
  sounds.finish();
  assert.deepEqual(played.map(s => s.id), ['start', 'finish', 'cheer']);
  assert.ok(played[2].time > played[1].time);
  sounds.begin();
  assert.equal(played[2].node.stopped, true);
  assert.equal(played[3].id, 'start');
});

test('음악만 켜면 대기와 결과에서는 반복하고 8초 추격전에서는 한 번만 재생한다', async () => {
  const { played, sounds } = audioFixture();
  await sounds.enable('music');
  sounds.score('parade');
  sounds.begin();
  sounds.finish();
  assert.deepEqual(played.map(s => s.id), ['parade', 'chase', 'parade']);
  assert.deepEqual(played.map(s => s.node.loop), [true, false, true]);
  assert.ok(played[0].node.stopped && played[1].node.stopped);
  sounds.stop();
  assert.ok(played[2].node.stopped);
});

test('효과음과 음악은 서로 독립적으로 끄고 경기 중 음악을 켜면 해당 구간부터 이어진다', async () => {
  const { played, sounds } = audioFixture();
  await sounds.enable('music');
  await sounds.enable('effects');
  sounds.begin();
  const music = played.find(s => s.id === 'chase');
  const effect = played.find(s => s.id === 'start');
  sounds.mute('music');
  assert.ok(music.node.stopped);
  assert.ok(!effect.node.stopped);
  await sounds.enable('music');
  sounds.score('chase', 3.75);
  const resumed = played.at(-1);
  assert.equal(resumed.offset, 3.75);
  sounds.mute('effects');
  assert.ok(effect.node.stopped);
  assert.ok(!resumed.node.stopped);
  sounds.finish();
  assert.deepEqual(played.slice(2).map(s => s.id), ['chase', 'parade']);
});
