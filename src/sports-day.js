import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cream = '#fff8dd', blue = '#4fa8df', coral = '#ff7164';
const yellow = '#ffdf64', orange = '#f8923d', ink = '#47303a';
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94 });

// Bake the little details into the scenery once. Only a chick and its baton
// need separate transforms; no extra shadow-map passes for the crowd.
function kit() {
  const pieces = [];
  function add(shape, color, x = 0, y = 0, z = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute('uv');
    g.translate(x, y, z);
    const tint = new THREE.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(g);
  }
  function oval(color, x, y, z, w, h, d, tilt = 0) {
    add(new THREE.SphereGeometry(1, 12, 8).scale(w, h, d).rotateZ(tilt), color, x, y, z);
  }
  return { add, oval, bake: () => new THREE.Mesh(mergeGeometries(pieces), paint) };
}

function schoolyard() {
  const { add, oval, bake } = kit();
  const ground = -.22;
  add(new THREE.PlaneGeometry(32, 32).rotateX(-Math.PI / 2), '#92ce8c', 0, ground);
  function track(inner, outer, color, lift) {
    add(new THREE.RingGeometry(inner, outer, 160).rotateX(-Math.PI / 2), color, 0, ground + lift);
  }
  track(7, 8.18, '#eea389', .01);
  track(7.1, 7.39, '#cc816d', .02);
  track(7.73, 7.766, cream, .02);
  track(8.11, 8.18, cream, .02);
  for (const side of [-1, 1]) {
    const team = side < 0 ? blue : coral;
    // Two low, team-coloured benches just outside the running track.
    const bench = (width, height, depth, y, color) =>
      add(new THREE.BoxGeometry(width, height, depth).rotateY(-side * .86),
        color, side * 6.42, y, -5.5);
    bench(2.96, .055, 1.04, -.178, '#75b975');
    bench(2.87, .22, .88, -.059, team);
    bench(2.93, .082, .92, .093, cream);
    for (let i = -1; i <= 1; i++) {
      oval('#e3c597', side * (6.42 + i * .61), .137, -5.5 + i * .71, .32, .008, .25);
    }

    // Sparsely placed clover, flowers and striped sports cones in the corners.
    for (const [x, z] of [[7.47, -6.2], [4.62, -7.63], [6.92, 5.35],
      [5.82, 7.62], [7.65, 6.4], [4.52, 7.25], [7.9, -3.7]]) {
      for (const s of [-1, 1]) {
        oval('#60b979', side * x + s * .055, ground + .056, z, .042, .12, .05, -s * .61);
      }
    }
    for (const [x, z] of [[7.12, -7.18], [5.11, 7.23], [7.36, 5.65]]) {
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * .4;
        oval(cream, side * x + Math.sin(a) * .105, ground + .07,
          z + Math.cos(a) * .105, .089, .054, .089);
      }
      oval(yellow, side * x, ground + .12, z, .087, .063, .087);
    }
    const x = side * 6.31, z = 6.46;
    oval('#73b773', x, ground + .01, z, .57, .01, .46);
    add(new THREE.BoxGeometry(.74, .1, .74).rotateY(-side * .38), team, x, ground + .066, z);
    add(new THREE.CylinderGeometry(.067, .3, .73, 24), team, x, ground + .48, z);
    add(new THREE.CylinderGeometry(.154, .207, .159, 24), cream, x, ground + .5, z);
    oval(team, x, ground + .84, z, .067, .043, .067);
  }
  return bake();
}

// A little string of bunting at each top corner, clear of the timer and tags.
function bunting() {
  const { add, oval, bake } = kit();
  const colors = [coral, '#ffca48', '#44beac', blue, '#f693a5', '#ffbd45', coral, '#51beba'];
  const height = u => 4.29 + .47 * u * u;
  const back = -6.64;
  for (const side of [-1, 1]) {
    const points = Array.from({ length: 17 }, (_, i) => {
      const u = i / 8 - 1;
      return new THREE.Vector3(side * (5.64 + 2.85 * u), height(u), back);
    });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, .021, 6), cream);
    colors.forEach((color, i) => {
      const u = (i - 3.5) / 4;
      const x = side * (5.64 + u * 2.58), y = height(u * 2.58 / 2.85);
      const tilt = side * u * .3;
      const flag = new THREE.Shape();
      flag.moveTo(-.249, 0);
      flag.lineTo(.249, 0);
      if (i % 3 === 1) {
        flag.lineTo(.249, -.396);
        flag.lineTo(0, -.316);
        flag.lineTo(-.249, -.396);
      } else flag.lineTo(0, -.461);
      add(new THREE.ShapeGeometry(flag).rotateZ(tilt), color, x, y, back);
      if (i % 3 === 1) oval(cream, x + Math.sin(tilt) * .17, y - .17, back + .01, .086, .086, .015);
    });
  }
  const flags = bake();
  flags.position.y = .32;
  flags.rotation.set(-Math.atan2(12, 20), 0, 0, 'YXZ');
  return flags;
}

export const WAKE_DURATION = 1.75;

function chick(mood) {
  const sleeping = mood === 'asleep', startled = mood === 'startled';
  const { oval, bake } = kit();
  oval(yellow, 0, 0, 0, .326, .315, .298);
  for (const s of [-1, 1]) {
    oval(orange, s * .128, -.285, .09, .09, .049, .119);
    if (startled) oval('#ffcc45', s * .338, .066, .012, .076, .145, .102, -s * .98);
    else oval('#ffcc45', s * .292, -.088, .012, .075, .133, .105, s * .45);
    oval(yellow, s * .041, .306, 0, .04, .087, .043, -s * .59);
    if (startled) {
      oval('#ffffff', s * .121, .043, .276, .078, .088, .036);
      oval(ink, s * .121, .043, .312, .027, .031, .016);
    } else {
      oval(ink, s * .121, .036, .276, sleeping ? .05 : .025,
        sleeping ? .013 : .033, .017, sleeping ? s * .09 : 0);
    }
    oval('#ff987c', s * .185, -.036, .241, .042, .023, .018);
  }
  oval(orange, 0, -.025, .291, .076, startled ? .074 : .039, .062);
  if (startled) {
    oval('#9d412e', 0, -.032, .348, .042, .048, .012);
    oval('#ff5441', -.23, .548, .08, .044, .12, .04, .21);
    oval('#ff5441', -.193, .38, .08, .043, .043, .04);
  }
  if (sleeping) {
    for (const y of [.34, .47]) oval(cream, -.235, y, .08, .085, .018, .018);
    oval(cream, -.235, .405, .08, .018, .096, .018, -.81);
  }
  return bake();
}

function poseSleeper(fan, faces, phase, age) {
  const sleepPitch = -.09 + .19 * Math.sin(phase * 2.8);
  if (age >= WAKE_DURATION) {
    fan.geometry = faces.asleep;
    fan.position.y = .452;
    fan.rotation.set(sleepPitch, .21, .22);
    fan.scale.setScalar(1);
    return;
  }
  const { smoothstep, lerp } = THREE.MathUtils;
  const jump = Math.sin(Math.PI * Math.min(age / .36, 1));
  const land = 1 - smoothstep(Math.abs(age - .36), 0, .095);
  const drowsy = smoothstep(age, 1.04, WAKE_DURATION);
  const glance = Math.sin((age - .36) * 11) * smoothstep(age, .36, .55) * (1 - drowsy);
  fan.geometry = age < .53 ? faces.startled : age < 1.28 ? faces.alert : faces.asleep;
  fan.position.y = .452 + .54 * jump - .05 * land;
  fan.scale.set(1 + .18 * land, 1 + .14 * jump - .22 * land, 1);
  fan.rotation.set(lerp(-.46, sleepPitch, drowsy), .21 + .58 * glance,
    -.16 * jump + .22 * drowsy + .07 * glance, 'YXZ');
}

function baton(color) {
  const { oval, add, bake } = kit();
  oval(cream, 0, .09, 0, .038, .15, .038);
  add(new THREE.CylinderGeometry(.06, .06, .265, 10), color, 0, .28);
  oval(color, 0, .409, 0, .06, .06, .06);
  oval(yellow, 0, 0, 0, .083, .07, .077);
  const stick = bake();
  stick.name = 'baton';
  return stick;
}

export function sportsDay(scene) {
  const stands = new THREE.Group();
  stands.name = 'bleachers';
  const flags = bunting();
  scene.add(schoolyard(), flags, stands);
  const awake = chick('alert');
  const sleeper = chick('asleep');
  const faces = { asleep: sleeper.geometry, startled: chick('startled').geometry, alert: awake.geometry };
  const fans = [];
  for (const side of [-1, 1]) {
    const stick = baton(side < 0 ? blue : coral);
    for (let i = -1; i <= 1; i++) {
      const sleepy = side === -1 && i === 1;
      const fan = sleepy ? sleeper : awake.clone();
      fan.name = sleepy ? 'sleepy' : 'fan';
      fan.position.set(side * (6.42 + i * .61), .452, -5.5 + i * .71);
      const wand = sleepy ? null : stick.clone();
      if (wand) {
        wand.position.set(side * .315, -.048, .135);
        fan.add(wand);
      }
      stands.add(fan);
      fans.push({ fan, wand, side });
    }
  }

  function cheer(state, crown, resultTime, wakeAge) {
    const { hit, elapsed, scuffle, time } = state;
    const age = scuffle?.type === 'tangle' ? scuffle.age : hit?.type === 'trip' ? elapsed : Infinity;
    const phase = time + resultTime;
    const party = THREE.MathUtils.smoothstep(resultTime, 0, .31);
    fans.forEach(({ fan, wand, side }, i) => {
      if (!wand) {
        poseSleeper(fan, faces, phase, wakeAge);
        return;
      }
      const t = THREE.MathUtils.clamp((age - .1 - .018 * i) / .3, 0, 1);
      const startle = Math.sin(t * Math.PI);
      const wave = Math.sin(resultTime * 11.6 + i * 1.15);
      fan.position.y = .452 + startle * .21 + party * .143 * Math.max(0, wave);
      fan.rotation.set(-.31 - .088 * crown.y, -.39 * side + crown.x * .127,
        party * .17 * wave - side * startle * .16, 'YXZ');
      wand.rotation.z = -side * (.6 - startle * .45 - party * (.39 + wave * .68));
    });
  }
  return { flags, cheer, sleeper };
}
