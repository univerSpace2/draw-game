import { MathUtils } from 'three';

const { smoothstep, lerp } = MathUtils;
const pulse = (t, start, peak, end) =>
  smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));

export function actScuffle(player, index, event) {
  const { a, b, side, type, age, x, z } = event;
  if (index !== a && index !== b) return;
  const { model } = player;
  const prankster = index === a;
  const inward = prankster ? side : -side;
  const touch = pulse(age, -.14, 0, .19);
  const tangle = type === 'tangle';
  model.position.x = lerp(model.position.x, x - inward * .77, touch);
  model.position.z = lerp(model.position.z, z, .73 * touch);
  model.rotation.y = lerp(model.rotation.y, inward * .38, touch);
  model.rotation.z = lerp(model.rotation.z, inward * (tangle ? .12 : -.2), touch);

  if (tangle) {
    // The victim falls first, taking the smug tripper down a beat later.
    const delay = prankster ? .048 : 0;
    const flop = smoothstep(age, delay, delay + .105) * (1 - smoothstep(age, .235, .4));
    player.expression = age < delay ? (prankster && age < 0 ? 'smug' : 'panic')
      : age < .21 ? 'squeeze' : 'dizzy';
    model.rotation.z = lerp(model.rotation.z, inward * 1.62, flop);
    model.position.y = lerp(model.position.y, .67, flop);
    model.scale.x *= 1 - .13 * flop;
    player.react('slump', age * 35, flop);
    player.reach(inward, event, pulse(age, -.12, 0, .08));
  } else if (prankster) {
    player.expression = age < .06 ? 'angry' : 'smug';
    model.rotation.z -= inward * .2 * touch;
    player.reach(inward, event, pulse(age, -.13, -.02, .1));
  } else {
    const recoil = pulse(age, 0, .14, .4);
    player.expression = age < 0 ? 'panic' : age < .12 ? 'squeeze' : 'dizzy';
    const room = Math.sqrt(36 - model.position.z ** 2) + inward * model.position.x;
    model.position.x -= inward * Math.min(.31 * recoil, Math.max(0, room));
    model.position.y += .36 * recoil;
    model.rotation.z = lerp(model.rotation.z, inward * .92, recoil);
    player.react('boo', age * 24, recoil);
  }
}

// Layer the short stunts over the ordinary run cycle. Nothing here moves the draw clock.
export function actOut(player, index, duel) {
  const { type, age, side, from, to, opponent } = duel;
  const { model } = player;
  const king = index === from;
  const direction = king ? side : -side;
  if (type === 'leap' && index === to) {
    const jump = pulse(age, -.34, -.035, .26);
    model.position.y += .89 * jump;
    model.rotation.z += side * .6 * jump;
    player.react('dance', age * 12, jump);
  }
  if (type === 'trip' && king) {
    const wobble = pulse(age, -.35, -.13, .04);
    const flat = smoothstep(age, 0, .145) * (1 - smoothstep(age, .38, .65));
    player.expression = age < 0 ? 'panic' : age < .36 ? 'squeeze' : 'dizzy';
    model.rotation.y = lerp(model.rotation.y, side * .73, Math.max(wobble, flat));
    model.rotation.z += .38 * wobble * Math.sin(44 * age);
    model.rotation.x += 1.68 * flat;
    model.scale.z *= 1 - .23 * flat;
    model.position.y = lerp(model.position.y, .56, flat);
    player.react('slump', age * 28, Math.max(wobble, flat));
  }
  if (type === 'crash' && (king || index === opponent)) {
    // Look over the shoulder, slam on the brakes, then cartwheel apart.
    const approach = pulse(age, -.42, -.13, .08);
    const glance = king ? pulse(age, -.42, -.27, -.09) : 0;
    const squash = pulse(age, -.065, .035, .13);
    const rebound = pulse(age, .045, .21, .48);
    player.expression = age < 0 ? 'panic' : age < .13 ? 'squeeze' : 'dizzy';
    model.rotation.y = lerp(model.rotation.y, direction * .56, approach) - glance * direction;
    model.rotation.z += direction * (rebound * 1.52 - .27 * approach);
    model.scale.x *= 1 - .21 * squash;
    model.scale.y *= 1 + .13 * squash;
    model.position.x += direction * .18 * squash;
    model.position.y += rebound * .46;
    player.react('boo', age * 24, Math.max(approach, rebound));
  }
  if (type === 'trip' || type === 'crash') {
    if (index !== to || index === opponent) return;
    const scoop = pulse(age, .14, .34, duel.duration);
    model.rotation.x += (type === 'trip' ? .61 : -.28) * scoop;
    model.position.y += (type === 'trip' ? -.13 : .29) * scoop;
    player.expression = age < .12 ? 'neutral' : age < .32 ? 'panic' : 'smug';
    player.react('dance', age * 9, scoop);
  }
}
