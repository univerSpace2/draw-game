import { MathUtils } from 'three';

const { lerp, smoothstep } = MathUtils;
const tau = Math.PI * 2;

// Leave the centre clear for the winner, and the bottom edge for replay.
export function arrangeResults(players, state) {
  const slots = [
    [-4.95, 1.1], [4.95, 1.1], [-2.65, -2.45], [2.65, -2.45],
    [-2.69, 4.05], [2.69, 4.05], [-4.8, -1.92],
  ].slice(0, players.length - 1);
  if (players.length <= 3) slots.forEach(point => { point[0] *= .62; });
  if (players.length === 8) slots[2][0] = -2.08;
  const reactions = ['boo', 'cry', 'slump'];
  players.forEach((player, i) => {
    if (i === state.holder) {
      player.finish = { x: 0, z: .76, action: 'dance' };
      return;
    }
    const pos = state.positions[i];
    const distance = ([x, z]) => Math.hypot(x - pos.x, z - pos.z);
    slots.sort((a, b) => distance(a) - distance(b));
    const [x, z] = slots.shift();
    const rank = (i - state.holder + players.length - 1) % players.length;
    const action = reactions[(rank + state.holder) % reactions.length];
    player.finish = { x, z, action };
  });
}

// Start from the frozen last frame on every tick. No pose accumulates over time.
export function animateResult(player, seconds, index) {
  const { model, finish: { x, z, action } } = player;
  const blend = smoothstep(seconds, 0, .57);
  const phase = action === 'dance' ? seconds * tau / .84 : seconds * (6 + index * .45) + index;
  const wave = Math.sin(phase);
  let pitch = -.28, yaw = 0, roll = 0, dx = 0, hop = 0, squash = 0, face;
  if (action === 'dance') {
    // Two hip swings, a cheeky shimmy and a jumping turn every eight beats.
    const bar = seconds % 3.36;
    const spin = smoothstep(bar, 2.6, 3.27);
    const shimmy = smoothstep(bar, 1.53, 1.8) * (1 - smoothstep(bar, 2.45, 2.7));
    dx = .29 * wave;
    hop = .19 * wave ** 2 + .39 * Math.sin(spin * Math.PI);
    roll = -.3 * wave + .12 * shimmy * Math.sin(phase * 4);
    yaw = .45 * wave + .48 * shimmy * Math.sin(phase * 3) + spin * tau;
    pitch -= .12 * Math.sin(phase * 2);
    squash = .075 * Math.cos(phase * 2);
    face = shimmy > .5 ? 'smug' : 'happy';
  } else if (action === 'boo') {
    yaw = -Math.sign(x) * .53 + .19 * wave;
    roll = .14 * wave;
    hop = .22 * Math.max(0, Math.sin(phase * 2));
    face = 'angry';
  } else if (action === 'cry') {
    pitch = -.22 + .105 * wave;
    roll = .07 * Math.sin(phase * 3);
    squash = .08 + .042 * wave;
    face = 'sad';
  } else {
    // Fall face-first, kick both feet, try to get back up, then flop again.
    const flop = smoothstep(Math.sin(phase * .42), -.85, .25);
    pitch = .2 + flop * 1.19;
    roll = .12 * wave;
    yaw = -.34 * Math.sign(x);
    squash = flop * (.18 + .04 * wave);
    hop = -.12 * flop;
    face = 'squeeze';
  }
  player.reaction = action;
  player.expression = face;
  player.express(face, seconds);
  player.react(action, phase, blend);
  model.position.x = lerp(model.position.x, x + dx, blend);
  model.position.z = lerp(model.position.z, z, blend);
  model.position.y = lerp(model.position.y, .84 * model.scale.y + hop - squash * .55, blend);
  model.scale.x *= 1 + squash * blend;
  model.scale.y *= 1 - squash * blend;
  model.rotation.set(lerp(model.rotation.x, pitch, blend), lerp(model.rotation.y, yaw, blend),
    lerp(model.rotation.z, roll, blend), 'YXZ');
}
