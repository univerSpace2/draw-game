import * as THREE from 'three';
import { animal, crown } from './animals.js';
import { DURATION, lineup } from './match.js';
import { animateResult, arrangeResults } from './results.js';
import { actOut, actScuffle } from './stunts.js';
import { sportsDay } from './sports-day.js';

// A soft contact patch keeps the little feet grounded even in the jump poses.
function contactMaterial() {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const u = ((i % size) + .5) / size * 2 - 1;
    const v = (Math.floor(i / size) + .5) / size * 2 - 1;
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - u*u - v*v) ** 3], i * 4);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({
    color: '#3a605d', map, transparent: true, opacity: .29, depthWrite: false,
  });
}

function arena(scene) {
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(7.16, 7.1, .26, 160),
    new THREE.MeshStandardMaterial({ color: '#bce6bd' }),
  );
  disc.position.y = -.13;
  disc.receiveShadow = true;
  scene.add(disc);
  const edge = new THREE.Mesh(
    new THREE.TorusGeometry(7.16, .167, 24, 160),
    new THREE.MeshStandardMaterial({ color: '#fff6e4' }),
  );
  edge.rotation.x = Math.PI / 2;
  scene.add(edge);
  const line = new THREE.Mesh(
    new THREE.RingGeometry(6.54, 6.586, 160),
    new THREE.MeshBasicMaterial({ color: '#f7fff5', transparent: true, opacity: .74 }),
  );
  line.rotation.x = -Math.PI / 2;
  line.position.y = .006;
  scene.add(line);
}

function lights(scene) {
  const key = new THREE.DirectionalLight('#fff7ee', 1.85);
  key.position.set(-5, 10, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -8, right: 8, bottom: -8, top: 8, near: 1, far: 24 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .022;
  key.shadow.bias = -.00025;
  key.shadow.radius = 2.5;
  const rim = new THREE.DirectionalLight('#fff9e9', .9);
  rim.position.set(4, 4, -6);
  scene.add(key, rim, new THREE.HemisphereLight('#fffaff', '#ffede2', 1.68));
}

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#92ce8c');
  arena(scene);
  lights(scene);
  const sports = sportsDay(scene);
  const camera = new THREE.OrthographicCamera(-8, 8, 4.5, -4.5, .1, 70);
  const shadow = contactMaterial();
  const patch = new THREE.PlaneGeometry(2.45, 1.9);
  const cast = lineup.map(([kind]) => {
    const actor = animal(kind);
    const shade = new THREE.Mesh(patch, shadow);
    shade.rotation.x = -Math.PI / 2;
    scene.add(actor.model, shade);
    const head = new THREE.Vector3();
    const anchor = new THREE.Vector3();
    return { kind, ...actor, shade, head, anchor };
  });
  const players = [];
  let arranged = false;
  function setRoster(roster) {
    // Keep the same meshes and materials even when the list is edited many times.
    for (const p of cast) p.model.visible = p.shade.visible = false;
    players.length = 0;
    for (const entry of roster) {
      const p = cast.find(actor => actor.kind === entry[0]);
      p.model.visible = p.shade.visible = true;
      p.label = entry[1];
      p.start = entry;
      players.push(p);
    }
    arranged = false;
  }
  setRoster(lineup);
  const hat = crown();
  const floor = new THREE.Vector3(0, .015, 0);
  const dropped = new THREE.Vector3();
  const hatScreen = new THREE.Vector3();
  const sleepyScreen = new THREE.Vector3();
  const halo = new THREE.Mesh(new THREE.RingGeometry(.91, 1.01, 48),
    new THREE.MeshBasicMaterial({ color: '#ffcd38' }));
  halo.rotation.x = -Math.PI / 2;
  scene.add(hat, halo);
  const spark = new THREE.SphereGeometry(1, 10, 6);
  const rays = Array.from({ length: 8 }, (_, i) => {
    const ray = new THREE.Mesh(spark, new THREE.MeshBasicMaterial({ color: i % 2 ? '#fffdf3' : '#ffb70a' }));
    ray.rotation.z = -i * Math.PI / 4;
    ray.visible = false;
    scene.add(ray);
    return ray;
  });

  function pose(state, resultTime = 0, wakeAge = Infinity) {
    const { time, elapsed, holder, flight, pickup, hit, positions, duel, scuffle } = state;
    if (resultTime > 0 && !arranged) arrangeResults(players, state);
    arranged = resultTime > 0;
    const settle = THREE.MathUtils.smoothstep(time, DURATION - .27, DURATION);
    const takeoff = Math.min(time * 6, 1);
    const tackle = hit?.type === 'steal' || hit?.type === 'leap';
    players.forEach((p, i) => {
      const { model, shade, kind } = p;
      const { x, z, stride } = positions[i];
      p.holder = holder === i;
      const step = (time * 17 + .45 * time * time) + i * 2;
      const knock = tackle && hit.from === i && elapsed < .64 ? Math.sin(elapsed / .64 * Math.PI) : 0;
      const attack = tackle && hit.to === i && elapsed < .4 ? Math.sin(elapsed / .4 * Math.PI) : 0;
      const win = p.holder ? settle : 0;
      const energy = 1 - settle;
      const defending = duel?.from === i;
      const fighting = (defending || duel?.to === i) && (duel.type === 'steal' || duel.type === 'leap');
      const age = duel?.age ?? 0;
      let mood = win > .5 ? 'happy' : 'neutral';
      if (fighting) {
        if (age < 0) mood = defending ? 'panic' : 'angry';
        else if (age < .13) mood = 'squeeze';
        else mood = defending ? 'dizzy' : 'happy';
      }
      p.expression = mood;

      // Wind up facing the rival, then compress briefly at contact and spring back.
      const tussle = fighting ? THREE.MathUtils.smoothstep(age, -.42, -.14)
        * (1 - THREE.MathUtils.smoothstep(age, .04, .28)) : 0;
      const push = fighting ? duel.side * (defending ? 1 : -1) : 0;
      const bump = fighting ? 1 - THREE.MathUtils.smoothstep(Math.abs(age - .035), 0, .115) : 0;
      const hop = Math.abs(Math.sin(step)) * .14 * energy + .36 * knock + .29 * attack;
      const growing = pickup?.to === i ? pickup.progress : 0;
      const size = 1 + (p.holder ? .1 : growing * .1) + win * .17;
      const squash = .05 * Math.cos(2 * step) * energy - .145 * bump;
      model.scale.set(size * (1 + squash), size * (1 - squash), size);
      const [, , , , yaw, roll, jump] = p.start;
      const lean = (-.23 * stride + .11 * Math.sin(step)) * energy;
      const tumble = knock ? hit.side * knock * 1.85 : 0;
      const facing = THREE.MathUtils.lerp(stride * .78 * energy, push * .37, tussle);
      model.rotation.set(-.28, THREE.MathUtils.lerp(yaw, facing, takeoff),
        THREE.MathUtils.lerp(roll, lean + tumble - push * .23 * tussle, takeoff), 'YXZ');
      model.position.set(x + push * (.13 * bump + .045 * Math.sin(64 * age) * tussle),
        .84 * size + THREE.MathUtils.lerp(jump, hop, takeoff), z);
      p.run(step, energy, win + attack, tussle);
      if (duel) actOut(p, i, duel);
      if (scuffle) actScuffle(p, i, scuffle);
      p.express(p.expression, i === scuffle?.a || i === scuffle?.b ? scuffle.age : age);
      p.reaction = null;
      if (arranged) animateResult(p, resultTime, i);
      shade.position.set(model.position.x, .012, model.position.z);
      shade.scale.setScalar(Math.max(.38, size - (model.position.y - .84 * size) * .52));
      // Keep the crown clear of the rabbit's ears and the pig's beret.
      const height = kind === 'rabbit' ? 1.02 : kind === 'pig' ? .8 : .695;
      p.head.set(-.035, height, kind === 'rabbit' ? .22 : 0)
        .multiply(model.scale).applyQuaternion(model.quaternion).add(model.position);
      const ears = kind === 'rabbit' ? 1.38 : kind === 'bear' ? 1.09 : .94;
      p.lift = (p.holder ? height + .95 : ears + .12) * size / 4.5;
    });

    // One crown in world space, not a copy toggled on each contender.
    const t = flight?.progress ?? pickup?.progress ?? 0;
    let arc = 4 * t * (1 - t);
    const to = players[flight?.to ?? pickup?.to ?? holder];
    const spill = flight?.type === 'trip';
    if (spill) {
      // Drop, one short bounce, a visible pause on the floor, then a new pickup.
      dropped.set(flight.x, floor.y, flight.z + .76);
      const fall = Math.min(1, t / .36);
      const bounce = THREE.MathUtils.clamp((t - .36) / .18, 0, 1);
      const lift = Math.max(0, (t - .7) / .3);
      hat.position.lerpVectors(players[flight.from].head, dropped, fall);
      hat.position.y += 2.2 * fall * (1 - fall) + .19 * Math.sin(bounce * Math.PI);
      hat.position.lerp(to.head, lift);
      arc = 4 * lift * (1 - lift);
      hat.position.y += arc * .59;
      hat.rotation.set(-.17 * (1 - fall + lift), Math.PI * 2 * (fall + lift),
        flight.side * .62 * Math.sin(fall * Math.PI) + .12 * (1 - fall + lift));
      hat.scale.setScalar(1.28 + .13 * (fall - lift));
    } else if (pickup) {
      hat.position.lerpVectors(floor, to?.head ?? floor, t);
      hat.position.y += arc * .92;
      hat.rotation.set(-.17 * t, t * Math.PI * 2, .12 * t);
      hat.scale.setScalar(1.6 - .32 * t);
    } else {
      const from = players[flight?.from ?? holder];
      hat.position.lerpVectors(from.head, to.head, t);
      hat.position.y += arc * (flight?.type === 'crash' ? 1.62 : flight?.type === 'leap' ? .48 : 1.22);
      hat.rotation.set(-.17, t * Math.PI * 2, .12 + arc * .43 + (arranged ? to.model.rotation.z : 0));
      hat.scale.setScalar(1.28 + arc * .21 + settle * .12);
    }
    sports.cheer(state, hat.position, resultTime, wakeAge);
    halo.visible = spill ? t >= .36 && t <= .7 : !flight && (!pickup || t === 0);
    halo.position.copy(spill ? dropped : pickup ? floor : to.model.position);
    halo.position.y = .018;
    halo.scale.setScalar(1 + settle * .3);
    rays.forEach((ray, i) => {
      ray.visible = arc > 0 || settle > 0;
      if (!ray.visible) return;
      const angle = Math.PI * i / 4 + resultTime * .7;
      const radius = arc > 0 ? .55 + t * .64 : 1.16 + .095 * Math.sin(resultTime * 6);
      ray.position.copy(hat.position);
      ray.position.x += Math.sin(angle) * radius;
      ray.position.y += .18 + Math.cos(angle) * radius;
      ray.scale.set(.039, .17, .039).multiplyScalar(arc || settle);
    });
  }

  function orbit(angle) {
    sports.flags.rotation.y = angle;
    camera.position.set(20 * Math.sin(angle), 12.32, 20 * Math.cos(angle));
    camera.lookAt(0, .32, 0);
    camera.updateMatrixWorld();
    for (const { model, anchor } of players) anchor.copy(model.position).project(camera);
    hatScreen.copy(hat.position).project(camera);
    sleepyScreen.copy(sports.sleeper.position).project(camera);
  }
  return { scene, camera, players, orbit, pose, hat, halo, hatScreen, sleepyScreen, setRoster };
}
