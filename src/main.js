import { WebGLRenderer, PCFShadowMap, MathUtils } from 'three';
import { createScene } from './scene.js';
import { createMatch, DURATION, lineup, readyState } from './match.js';
import { drawFight, drawResult } from './fight-effects.js';
import { mountEditor } from './editor.js';
import { createSounds, playEvents } from './sounds.js';
import { WAKE_DURATION } from './sports-day.js';

const canvas = document.querySelector('canvas');
const preview = document.querySelector('main');
try {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (context) mount(context);
} catch (error) {
  console.warn('3D 초기화 실패: 예시 영상으로 표시합니다.', error);
}

function mount(context) {
  const { scene, camera, players, orbit, pose, hatScreen, sleepyScreen, setRoster } = createScene();
  const timer = document.querySelector('#timer');
  const play = document.querySelector('#play');
  const actions = document.querySelector('#actions');
  const sleepy = document.querySelector('#sleepy');
  const sounds = createSounds(__SOUND_BANK__);
  const effects = document.createElement('canvas');
  effects.setAttribute('aria-hidden', 'true');
  effects.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  canvas.after(effects);
  const ink = effects.getContext('2d');
  const renderer = new WebGLRenderer({ canvas, context, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const labels = lineup.map(() => {
    const tag = document.createElement('span');
    tag.className = 'name';
    canvas.parentElement.append(tag);
    return tag;
  });

  // Keep labels off the crown and hide lower-priority tags during a tight scrum.
  function placeLabels(heads) {
    const placed = [];
    const hatX = (1 + hatScreen.x) * 800, hatY = (1 - hatScreen.y) * 450;
    const order = players.map((_, i) => i).sort((a, b) => +players[b].holder - +players[a].holder);
    for (const i of order) {
      const { holder, lift } = players[i];
      const tag = labels[i];
      const x = heads[i].x;
      let y = heads[i].y - lift * 450;
      if (holder) y = Math.min(y, hatY - 86);
      const obscured = !holder && (
        (Math.abs(hatX - x) < 109 && Math.abs(hatY - y + 8) < 104) ||
        heads.some((h, j) => j !== i && Math.abs(h.x - x) < 93 && Math.abs(h.y - y + 20) < 76) ||
        placed.some(tag => Math.abs(tag.x - x) < 94 && Math.abs(tag.y - y) < 45) ||
        (Math.abs(x - 800) < 162 && y < 134)
      );
      tag.style.opacity = obscured ? '0' : '1';
      if (!obscured) placed.push({ x, y });
      tag.classList.toggle('holder', holder);
      tag.style.left = x / 16 + '%';
      tag.style.top = Math.max(50, y) / 9 + '%';
    }
  }

  let angle = 0;
  let resultTime = 0;
  function paint() {
    orbit(angle);
    sleepy.style.left = (1 + sleepyScreen.x) * 50 + '%';
    sleepy.style.top = (1 - sleepyScreen.y) * 50 + '%';
    const heads = players.map(({ anchor }) => ({
      x: (1 + anchor.x) * 800, y: (1 - anchor.y) * 450,
    }));
    placeLabels(heads);
    drawFight(ink, heads, state.duel, hatScreen, state.scuffle);
    if (resultTime > 0) drawResult(ink, heads, players, resultTime);
    renderer.render(scene, camera);
    // Keep the recorded demo available until WebGL has drawn a frame.
    preview.classList.toggle('live', !context.isContextLost() && renderer.info.render.calls > 0);
  }
  let roster = lineup;
  let match, state, frame;
  let started = null;
  let paused = null;
  let wokeAt = null;

  function prepare(entries) {
    cancelAnimationFrame(frame);
    sounds.stop();
    roster = entries;
    setRoster(roster);
    labels.forEach((tag, i) => {
      tag.hidden = !players[i];
      tag.textContent = players[i]?.label ?? '';
      tag.classList.remove('holder');
    });
    started = paused = wokeAt = null;
    resultTime = 0;
    state = readyState(roster);
    pose(state);
    timer.className = '';
    timer.setAttribute('role', 'timer');
    timer.style.setProperty('--left', '100%');
    timer.textContent = DURATION.toFixed(1);
    play.textContent = '뽑기 시작';
    actions.hidden = false;
  }

  function advance(now) {
    const before = state;
    const elapsed = Math.max(0, (now - started) / 1000);
    // Freeze the winner once, but render the celebration on every animation frame.
    if (elapsed < DURATION) {
      state = match.sample(elapsed);
      const left = DURATION - state.time;
      timer.style.setProperty('--left', left / DURATION * 100 + '%');
      timer.classList.toggle('urgent', left <= 2);
      timer.textContent = (Math.ceil(left * 10) / 10).toFixed(1);
    } else if (state.time !== DURATION) {
      state = match.sample(DURATION);
      timer.classList.remove('urgent');
      timer.classList.add('result');
      timer.setAttribute('role', 'status');
      timer.textContent = players[state.holder].label + ' 당첨!';
      play.textContent = '다시 뽑기';
      actions.hidden = false;
      sounds.finish();
    }
    if (before !== state) playEvents(before, state, sounds.play);
    resultTime = Math.max(0, elapsed - DURATION);
  }

  // A poke on the setup screen borrows the same animation loop for just one
  // wake-up. It never starts a match or allocates a second running loop.
  function tick(now) {
    if (paused !== null) return;
    if (started !== null) advance(now);
    const age = wokeAt === null ? Infinity : Math.max(0, (now - wokeAt) / 1000);
    if (age >= WAKE_DURATION) wokeAt = null;
    pose(state, resultTime, age);
    paint();
    if (started !== null || wokeAt !== null) frame = requestAnimationFrame(tick);
  }

  sleepy.addEventListener('click', () => {
    const now = performance.now();
    if (wokeAt !== null && now - wokeAt < 550) return;
    const idle = started === null && wokeAt === null;
    wokeAt = now;
    sounds.play('peep');
    if (idle) tick(now);
  });

  function syncMusic() {
    if (document.hidden) return;
    if (started !== null && state.time < DURATION) sounds.score('chase', state.time);
    else sounds.score('parade', resultTime);
  }

  for (const button of document.querySelectorAll('[data-channel]')) {
    const { channel } = button.dataset;
    const label = button.getAttribute('aria-label');
    button.addEventListener('click', async () => {
      if (button.getAttribute('aria-pressed') === 'true') {
        sounds.mute(channel);
        button.setAttribute('aria-pressed', 'false');
        button.title = label + ' 켜기';
        return;
      }
      button.disabled = true;
      try {
        await sounds.enable(channel);
        if (channel === 'music') syncMusic();
        button.setAttribute('aria-pressed', 'true');
        button.title = label + ' 끄기';
      } catch (error) {
        sounds.mute(channel);
        button.title = label + ' 재생 실패. 다시 시도해 주세요.';
        console.warn(label + ' 준비 실패', error);
      } finally {
        button.disabled = false;
      }
    });
  }

  play.addEventListener('click', () => {
    if (actions.hidden) return;
    if (state.time === DURATION || timer.getAttribute('role') === 'alert') prepare(roster);
    try {
      match = createMatch(undefined, roster);
    } catch (error) {
      console.error('추첨 준비 실패', error);
      timer.className = 'result';
      timer.setAttribute('role', 'alert');
      timer.textContent = '추첨을 시작할 수 없어요. 다른 브라우저에서 시도해 주세요.';
      syncMusic();
      paint();
      return;
    }
    actions.hidden = true;
    cancelAnimationFrame(frame);
    started = performance.now();
    sounds.begin();
    tick(started);
  });
  mountEditor(() => roster, entries => {
    prepare(entries);
    syncMusic();
    paint();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      sounds.stop();
      if (started === null && wokeAt === null) return;
      paused = performance.now();
      cancelAnimationFrame(frame);
      return;
    }
    if (paused !== null) {
      const gap = performance.now() - paused;
      if (started !== null) started += gap;
      if (wokeAt !== null) wokeAt += gap;
      paused = null;
      frame = requestAnimationFrame(tick);
    }
    syncMusic();
  });

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75, 2048 / canvas.clientWidth));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    effects.width = canvas.width;
    effects.height = canvas.height;
    ink.setTransform(canvas.width / 1600, 0, 0, canvas.height / 900, 0, 0);
    paint();
  }
  let drag;
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, angle, id: e.pointerId };
  });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    angle = MathUtils.clamp(drag.angle + (drag.x - e.clientX) / canvas.clientWidth, -.14, .14);
    paint();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('webglcontextlost', () => preview.classList.remove('live'));
  canvas.addEventListener('webglcontextrestored', resize);
  window.addEventListener('resize', resize);
  prepare(roster);
  resize();
}
