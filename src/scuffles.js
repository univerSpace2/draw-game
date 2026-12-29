// Look for side-by-side runners on the recorded paths, not a new draw or a
// separate physics loop. Each gag fits between a landing and the next steal.
const WINDUP = .14;
const GET_UP = .4;

export function planScuffles(frames, hits, fps, firstLanding, random) {
  if (frames[0].length < 3) return [];
  const options = [];
  for (const [k, next] of hits.entries()) {
    const prev = hits[k - 1];
    const start = prev ? prev.at + prev.duration : firstLanding;
    const end = Math.min(next.at, 6.4); // Leave the final sprint to the crown.
    for (let f = Math.ceil((start + WINDUP) * fps); f / fps < end - GET_UP; f += 3) {
      const at = f / fps;
      const positions = frames[f];
      const free = [];
      for (let i = 0; i < positions.length; i++) {
        if (i === next.from) continue;
        // Reserve the old king's tumble and the next challenger's windup.
        if (prev && at - WINDUP < prev.at + .65 && (i === prev.from || i === prev.opponent)) continue;
        if (at + GET_UP > next.at - .42 && (i === next.to || i === next.opponent)) continue;
        for (const j of free) {
          const p = positions[i], q = positions[j];
          const dx = Math.abs(p.x - q.x), dz = Math.abs(p.z - q.z);
          if (dx < .85 || dz > 1.56 || Math.hypot(dx, dz) > 2.6) continue;
          const x = (p.x + q.x) / 2, z = (p.z + q.z) / 2;
          if (positions.some((other, id) => id !== i && id !== j &&
            Math.hypot(Math.abs(other.x - x) - .77, other.z - z) < 1.3)) continue;
          const king = positions[next.from];
          // Favour clean silhouettes away from the action, with some variation.
          const clear = Math.min(3, Math.hypot(x - king.x, (z - king.z) * .52));
          const score = clear - dz - Math.abs(dx - 1.6) + random() * .65;
          options.push({ at, x, z, score, a: i, b: j, side: Math.sign(q.x - p.x) });
        }
        free.push(i);
      }
    }
  }

  options.sort((a, b) => b.score - a.score);
  const first = options[0];
  if (!first) return [];
  const others = options.filter(e => Math.abs(e.at - first.at) > 1.45);
  const second = others.find(e => e.a !== first.a && e.b !== first.b &&
    e.a !== first.b && e.b !== first.a) ?? others[0];
  const types = random() < .5 ? ['shove', 'tangle'] : ['tangle', 'shove'];
  return [first, second].filter(Boolean).map(({ at, a, b, x, z, side }, i) => {
    if (random() < .5) {
      [a, b] = [b, a];
      side *= -1;
    }
    return { at, a, b, x, z, side, type: types[i] };
  });
}

export function scuffleAt(events, time) {
  const event = events.find(e => time >= e.at - WINDUP && time < e.at + GET_UP);
  return event ? { ...event, age: time - event.at } : null;
}
