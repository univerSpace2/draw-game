// Detect crossings on the match clock, not on repaints (resize, dragging, etc.).
export function playEvents(before, state, play) {
  const { time, hit, scuffle, holder } = state;
  if (time <= before.time || time - before.time > .25) return;
  if (hit && before.time < hit.at) {
    if (hit.type === 'trip') {
      play('trip', .64, 1.19);
      play('gasp', .43, 1.15, .14);
    } else if (hit.type === 'crash') play('bump', .75, .82);
    else if (hit.type === 'leap') play('leap', .49, .94);
    else play('bump', .43, 1.18);
  }
  if (scuffle && before.time < scuffle.at && time >= scuffle.at) {
    if (scuffle.type === 'tangle') {
      play('trip', .34, 1.48);
      play('gasp', .27, 1.32, .16);
    } else play('bump', .35, 1.32);
  }
  if (holder !== null && before.holder === null) {
    play('crown', .47, hit ? 1 + hit.side * .06 : .92);
  }
}

// One lazy context, two independent channels. Muting a channel also cancels
// its scheduled sounds, so an old cheer can't leak into the next round.
export function createSounds(bank, Context = globalThis.AudioContext ?? globalThis.webkitAudioContext) {
  let context;
  const buffers = {};
  const enabled = new Set();
  const active = { music: new Set(), effects: new Set() };

  async function enable(channel = 'effects') {
    context ??= new Context();
    await context.resume();
    if (!buffers[channel]) {
      const entries = await Promise.all(Object.entries(bank[channel]).map(async ([name, encoded]) => {
        const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
        return [name, await context.decodeAudioData(bytes.buffer)];
      }));
      buffers[channel] = Object.fromEntries(entries);
    }
    enabled.add(channel);
  }

  function voice(channel, name) {
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffers[channel][name];
    source.connect(gain);
    gain.connect(context.destination);
    const node = { source, volume: gain.gain };
    active[channel].add(node);
    source.onended = () => {
      active[channel].delete(node);
      source.disconnect();
      gain.disconnect();
    };
    return node;
  }

  function play(name, level = .55, rate = 1, delay = 0) {
    if (!enabled.has('effects') || context.state === 'suspended') return;
    const { source, volume } = voice('effects', name);
    volume.value = level;
    const at = context.currentTime + delay;
    source.playbackRate.setValueAtTime(rate, at);
    if (name === 'trip') source.playbackRate.exponentialRampToValueAtTime(rate * .48, at + .18);
    if (name === 'leap') source.playbackRate.exponentialRampToValueAtTime(rate * 1.55, at + .15);
    source.start(at);
  }

  function silence(channel) {
    for (const { source, volume } of active[channel]) {
      const now = context.currentTime;
      volume.cancelScheduledValues(now);
      volume.setValueAtTime(volume.value, now);
      volume.linearRampToValueAtTime(0, now + .012);
      source.stop(now + .013);
    }
    active[channel].clear();
  }

  function score(track, offset = 0, fade = .09) {
    if (!enabled.has('music')) return;
    silence('music');
    const { source, volume } = voice('music', track);
    const now = context.currentTime;
    source.loop = track === 'parade';
    volume.setValueAtTime(0, now);
    volume.linearRampToValueAtTime(source.loop ? .36 : .4, now + fade);
    source.start(now, source.loop ? offset % source.buffer.duration : offset);
  }

  function begin() {
    silence('effects');
    score('chase');
    play('start', .52, .84);
  }

  function finish() {
    // Leave space for the winning hit before bringing the parade back up.
    score('parade', 0, 1.25);
    play('finish', .71);
    play('cheer', .72, 1, .19);
  }

  function mute(channel = 'effects') {
    enabled.delete(channel);
    silence(channel);
  }

  function stop() {
    silence('music');
    silence('effects');
  }
  return { enable, play, score, begin, finish, stop, mute };
}
