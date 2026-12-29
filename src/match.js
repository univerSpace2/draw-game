import { planScuffles, scuffleAt } from './scuffles.js';
import { randomIndex, secureRandom } from './random.js';

export const DURATION = 8;
const cast = [
  ['pig', '만두'], ['cat', '피자'], ['bear', '국밥'], ['puppy', '치킨'],
  ['duck', '돈까스'], ['rabbit', '라면'], ['panda', '냉면'], ['penguin', '초밥'],
];

// Split the cast across the two sides, leaving a clear sightline to the crown.
const lanes = {
  1: [[4.2, .35]],
  2: [[3.35, -2.25], [3.35, 2.75]],
  3: [[2.7, -2.77], [5, .36], [2.7, 3.7]],
  4: [[2.1, -2.94], [5.32, -1.35], [4.03, 2.36], [1.94, 4.51]],
};
export function rosterFor(items) {
  return items.map((label, i) => {
    const side = i % 2 ? 1 : -1;
    const count = side === 1 ? Math.floor(items.length / 2) : Math.ceil(items.length / 2);
    const [x, z] = lanes[count][Math.floor(i / 2)];
    return [cast[i][0], label, side * x, z, -side * .47, side * .15, .04];
  });
}
export const lineup = rosterFor(cast.map(([, label]) => label));
export function splitItems(text) {
  return text.split(/[\r\n,，]+/).map(s => s.trim().normalize()).filter(Boolean);
}

export function parseItems(text) {
  const items = splitItems(text);
  if (items.length < 2 || items.length > lineup.length) throw new Error('항목을 2~8개 입력해 주세요.');
  if (items.some(name => [...name].length > 12)) throw new Error('항목 하나당 12자까지 입력할 수 있어요.');
  if (new Set(items).size < items.length) throw new Error('같은 이름이 있어요. 구분할 수 있게 바꿔 주세요.');
  return items;
}

const FPS = 60;
const LIFT = 27;
const LAND = 45;
const mix = (a, b, t) => a + (b - a) * t;
const limit = (value, max) => Math.min(max, Math.max(-max, value));

export function readyState(roster) {
  return {
    time: 0, elapsed: Infinity, holder: null, duel: null, flight: null, scuffle: null,
    pickup: { to: null, progress: 0 },
    positions: roster.map(([, , x, z]) => ({ x, z, stride: 0 })),
  };
}

// Keep the long gags away from the buzzer so every crown has time to land.
function planEncounters(count, random) {
  const order = ['steal', 'trip', 'crash', 'leap'];
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomIndex(random, i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  while (order.length < count) {
    const choices = ['steal', 'leap'].filter(type => type !== order.at(-1));
    order.push(choices[randomIndex(random, choices.length)]);
  }
  return order;
}

// A fixed step keeps the impacts and the result independent of the display frame rate.
// The two leads meet at the cue; everyone else pursues, jostles and gets pushed aside.
function separate(bodies, a, b, spill, minGap) {
  for (let i = 0; i < bodies.length; i++) {
    const p = bodies[i];
    for (let j = 0; j < i; j++) {
      const q = bodies[j];
      const dx = p.x - q.x, dz = p.z - q.z;
      const distance = Math.hypot(dx, dz) || .001;
      const weightP = i === a || i === b ? 0 : 1;
      const weightQ = j === a || j === b ? 0 : 1;
      const gap = minGap ?? (weightP + weightQ ? 1.65 : 1.42);
      if (distance >= gap) continue;
      const push = (gap - distance) / distance;
      const share = weightP === weightQ ? .5 : weightP;
      p.x += dx * push * share;
      p.z += dz * push * share;
      q.x -= dx * push * (1 - share);
      q.z -= dz * push * (1 - share);
    }
  }
  // A later collision can push an earlier runner out, so confine everyone last.
  for (let i = 0; i < bodies.length; i++) {
    const p = bodies[i];
    // Round the sides of a loose crown instead of standing in front of it.
    if (spill && i !== a && i !== b) {
      const dx = p.x - spill.x;
      const dz = p.z - spill.z - 1.9;
      const distance = Math.hypot(dx, dz * .56) || .001;
      const push = Math.max(0, 1.44 / distance - 1);
      p.x += dx * push;
      p.z += dz * push;
    }
    const scale = Math.min(1, 6 / Math.hypot(p.x, p.z));
    p.x *= scale;
    p.z = Math.max(-3.55, p.z * scale);
  }
}

// A spill leaves a clear patch for the loose crown. In a crash both runners
// recoil, and a third animal can dart through the gap before the next chase.
function recover(event, bodies, record) {
  const { type, from, to, opponent, x, z, side } = event;
  const steps = type === 'trip' ? 28 : type === 'crash' ? 17 : 0;
  if (!steps) return;
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    bodies.forEach((body, i) => {
      if (type === 'trip' && i === from) {
        body.x += side * .032 * (1 - t) ** 2;
      } else if (type === 'trip' && i === to) {
        body.x = mix(body.x, x + side * 1.12, .09);
        body.z = mix(body.z, z + .16, .08);
      } else if (type === 'crash' && (i === from || i === opponent)) {
        body.x += (i === from ? -side : side) * .13 * (1 - t);
        body.z += .017;
      } else if (i === to) {
        body.x = mix(body.x, x, .19);
        body.z = mix(body.z, z - .55, .12);
      } else {
        body.x += body.vx * (1 - t) / FPS;
        body.z += body.vz * (1 - t) / FPS;
      }
    });
    record(from, opponent ?? to, type === 'trip' ? event : null);
  }
}

function rushTargets(starts, carrier, smallField) {
  const targets = starts.map(({ x, z }, i) => {
    const first = i === carrier;
    const scale = (first ? 1.19 : 2.8) / Math.hypot(x, z);
    // Approach from the side in the foreground so the player doesn't hide the crown.
    if (first && z > 0) return { x: Math.sign(x) * 1.12, z: z * scale * .72 };
    return { x: x * scale, z: z * scale };
  });
  if (smallField) {
    // Converge on the flank opposite the first carrier. Larger crowds already
    // brush shoulders naturally as they rush in.
    const side = Math.sign(starts[carrier].z);
    const [a, b] = starts.map((_, i) => i).filter(i => i !== carrier)
      .sort((i, j) => side * (starts[i].z - starts[j].z))
      .slice(0, 2).sort((i, j) => starts[i].x - starts[j].x);
    const sameSide = starts[a].x * starts[b].x > 0;
    const x = sameSide ? Math.sign(starts[a].x) * 2.48 : 0;
    const z = sameSide ? -.1 : side > 0 ? -2.65 : 3.26;
    targets[a] = { x: x - .84, z };
    targets[b] = { x: x + .84, z };
  }
  return targets;
}

export function createMatch(random = secureRandom(), roster = lineup) {
  // Only this draw decides the winner. Initial positions and running speed do not.
  const winner = randomIndex(random, roster.length);
  const initialCarrier = randomIndex(random, roster.length);
  let carrier = initialCarrier;
  const mirror = random() < .5 ? -1 : 1;
  const cues = [
    [90, 2.35, .1], [170, -1.8, -1.04], [246, -.55, 2.32],
    [317, 2.08, -.52], [382, -1.95, .12], [449, .1, 1.28],
  ];
  // In a small field, give the two chasers a beat together before one of
  // them has to wind up for the first steal.
  const smallField = roster.length >= 3 && roster.length <= 5;
  if (smallField) cues[0][0] = 105;
  // With two players every steal swaps the crown. Vary the parity, not the odds.
  if (roster.length === 2 && winner !== carrier) {
    cues.splice(2, 1);
    cues.forEach((cue, i) => { cue[0] = 89 + i * 90; });
  }
  const order = planEncounters(cues.length, random);
  const bodies = roster.map(([, , x, z]) => ({
    x, z, vx: 0, vz: 0, phase: Math.atan2(z, x), speed: 3.1 + random() * 1.4,
  }));
  const snapshot = () => bodies.map(({ x, z }) => ({ x, z }));
  const frames = [snapshot()];
  const hits = [];

  function record(a, b, spill) {
    for (let pass = 0; pass < 3; pass++) separate(bodies, a, b, spill);
    const previous = frames.at(-1);
    bodies.forEach((body, i) => {
      const old = previous[i];
      const distance = Math.hypot(body.x - old.x, body.z - old.z);
      if (distance > .32) {
        body.x = mix(old.x, body.x, .32 / distance);
        body.z = mix(old.z, body.z, .32 / distance);
      }
    });
    // The speed limit can undo a push. Resolve actual overlaps without reapplying crowd steering.
    separate(bodies, a, b, null, 1.18);
    frames.push(snapshot());
  }

  // Rush in for the first 0.45s, then let the crown hop onto the nearest head.
  const targets = rushTargets(frames[0], initialCarrier, smallField);
  for (let step = 1; step <= LAND; step++) {
    bodies.forEach((body, i) => {
      const start = frames[0][i];
      const first = i === initialCarrier;
      const t = Math.min(1, step / (first ? LIFT : LAND));
      const u = t * (2 - t);
      body.x = mix(start.x, targets[i].x, u);
      body.z = mix(start.z, targets[i].z, u);
    });
    record(initialCarrier, -1);
  }

  for (let k = 0; k <= cues.length; k++) {
    const finish = k === cues.length;
    const type = order[k];
    const [end, rawX, z] = finish ? [FPS * DURATION, 0, .76] : cues[k];
    const x = rawX * mirror;
    const start = frames.length - 1;
    let rival = -1;
    if (k === cues.length - 1) rival = winner;
    else if (!finish) {
      const candidates = bodies.map((_, i) => i).filter(i =>
        i !== carrier && !(k === cues.length - 2 && i === winner));
      const fresh = candidates.filter(i => i !== hits.at(-1)?.from);
      const pool = fresh.length ? fresh : candidates;
      rival = pool[randomIndex(random, pool.length)];
    }
    // The next owner isn't necessarily the animal the fleeing king runs into.
    let partner = rival;
    if (type === 'crash' && bodies.length > 2) {
      const others = bodies.map((_, i) => i).filter(i => i !== carrier && i !== rival);
      partner = others[randomIndex(random, others.length)];
    }
    const side = !finish && bodies[partner].x < bodies[carrier].x ? -1 : 1;
    const accident = type === 'trip' || type === 'crash';
    const spill = type === 'trip' ? { x, z } : null;
    const gap = type === 'trip' ? 1.78 : .73;
    const lead = bodies[carrier];
    const initial = snapshot();
    for (let step = start + 1; step <= end; step++) {
      const t = (step - start) / (end - start);
      const arc = Math.sin(Math.PI * t);
      const prev = hits.at(-1);
      bodies.forEach((body, i) => {
        if (i === rival && rival !== partner) {
          // Approach the crash from behind. Replan from the last resolved
          // position so getting pushed aside never causes a jump through a runner.
          const distance = Math.hypot(x - body.x, z - 1.82 - body.z);
          const steer = Math.min(2 / (end - step + 2), .16 / distance);
          body.x = mix(body.x, x, steer);
          body.z = mix(body.z, z - 1.82, steer);
        } else if (i === carrier || i === partner) {
          const attack = i === partner;
          const direction = attack ? side : -side;
          const targetX = finish ? x : x + direction * gap;
          const bend = finish ? 0 : (attack ? -1 : 1) * mirror;
          const u = attack ? t * (.48 + .52 * t) : t * (2 - t);
          const oldX = body.x, oldZ = body.z;
          // Stay on opposite sides of the tackle to avoid crossing through each other.
          body.x = mix(initial[i].x, targetX, finish || accident ? t * (2 - t) : t)
            + (finish ? 0 : direction * (accident ? .92 : .52) * arc);
          body.z = mix(initial[i].z, z, u) + bend * .94 * arc;
          body.vx = (body.x - oldX) * FPS;
          body.vz = (body.z - oldZ) * FPS;
        } else {
          const lag = step - start;
          const stunned = i === prev?.from && prev.type !== 'trip' && prev.type !== 'crash' && lag < 23;
          const phase = body.phase + Math.sin(step * .032 + i) * .85;
          const reach = finish ? 4.7 : 2.65;
          const dx = lead.x + Math.cos(phase) * reach - body.x;
          const dz = lead.z + Math.sin(phase) * reach - body.z;
          const speed = Math.min(3, body.speed / (Math.hypot(dx, dz) || 1));
          body.vx = mix(body.vx, stunned ? -prev.side * 6 : dx * speed, .16);
          body.vz = mix(body.vz, stunned ? 1.5 : dz * speed, .16);
          body.x += body.vx / FPS;
          body.z += body.vz / FPS;
        }
      });
      record(carrier, partner, end - step < 26 ? spill : null);
    }
    if (!finish) {
      const duration = type === 'trip' ? .7 : type === 'crash' ? .48 : .36 - k * .019;
      const event = { type, x, z, at: end / FPS, from: carrier, to: rival, side, duration,
        opponent: type === 'trip' ? null : partner };
      hits.push(event);
      recover(event, bodies, record);
      carrier = rival;
    }
  }

  const scuffles = planScuffles(frames, hits, FPS, LAND / FPS, random);
  function sample(seconds) {
    const time = Math.max(0, Math.min(DURATION, seconds));
    const tick = time * FPS;
    const frame = Math.min(frames.length - 2, Math.floor(tick));
    const positions = frames[frame].map((a, i) => {
      const b = frames[frame + 1][i];
      const before = frames[Math.max(0, frame - 4)][i];
      const after = frames[Math.min(frames.length - 1, frame + 4)][i];
      return {
        x: mix(a.x, b.x, tick - frame), z: mix(a.z, b.z, tick - frame),
        stride: limit((after.x - before.x) * 2.3, 1),
      };
    });
    const hit = hits.findLast(event => event.at <= time);
    const elapsed = hit ? time - hit.at : Infinity;
    const flight = elapsed < hit?.duration ? { ...hit, progress: elapsed / hit.duration } : null;
    const pickup = tick < LAND
      ? { to: initialCarrier, progress: Math.max(0, (tick - LIFT) / (LAND - LIFT)) }
      : null;
    const holder = flight || pickup ? null : hit?.to ?? initialCarrier;
    // The visual cue starts before contact. It never changes the draw or the handoff.
    const contact = hits.find(event => time >= event.at - .42 &&
      time < event.at + (event.type === 'trip' ? .65 : .48));
    const duel = contact ? { ...contact, age: time - contact.at } : null;
    const scuffle = scuffleAt(scuffles, time);
    return { positions, holder, flight, hit, elapsed, time, duel, pickup, scuffle };
  }
  return { sample };
}
