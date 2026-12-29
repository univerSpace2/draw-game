// Detect crossings on the match clock, not on repaints (resize, dragging, etc.).
export function playEvents(before, state, play) {
  const { time, hit, scuffle, holder } = state;
  if (time <= before.time || time - before.time > .25) return;
  if (hit && before.time < hit.at) {
    if (hit.type === 'trip') play('trip', .68, 1.19);
    else if (hit.type === 'crash') play('bump', .8, .82);
    else play('bump', .43, hit.type === 'leap' ? 1.44 : 1.18);
  }
  if (scuffle && before.time < scuffle.at && time >= scuffle.at) {
    if (scuffle.type === 'tangle') play('trip', .36, 1.48);
    else play('bump', .35, 1.32);
  }
  if (holder !== null && before.holder === null) {
    play('crown', .47, hit ? 1 + hit.side * .06 : .92);
  }
}

// No audio device, decoding or sound until the user presses the speaker.
export function createSounds(bank, Context = globalThis.AudioContext ?? globalThis.webkitAudioContext) {
  let context, buffers, enabled = false;
  const active = new Set();

  async function enable() {
    context ??= new Context();
    await context.resume();
    if (!buffers) {
      const entries = await Promise.all(Object.entries(bank).map(async ([name, encoded]) => {
        const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
        return [name, await context.decodeAudioData(bytes.buffer)];
      }));
      buffers = Object.fromEntries(entries);
    }
    enabled = true;
  }

  function play(name, volume = .55, rate = 1) {
    if (!enabled || context.state === 'suspended') return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffers[name];
    gain.gain.value = volume;
    const now = context.currentTime;
    source.playbackRate.setValueAtTime(rate, now);
    // A little pitch dive makes a fall sound different from a shoulder bump.
    if (name === 'trip') source.playbackRate.exponentialRampToValueAtTime(rate * .48, now + .18);
    source.connect(gain);
    gain.connect(context.destination);
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      gain.disconnect();
    };
    source.start(now);
  }

  function stop() {
    for (const source of active) source.stop();
    active.clear();
  }

  function mute() {
    enabled = false;
    stop();
  }
  return { enable, play, stop, mute };
}
