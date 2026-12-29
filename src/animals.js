import * as THREE from 'three';

const cream = '#fff7e7', ink = '#322837', coral = '#ff5453', orange = '#ff8935';
const fur = {
  pig: '#ffa4ae', cat: '#ffa85e', bear: '#bd7950', puppy: '#f8ca8c',
  duck: '#ffdf47', rabbit: '#fffaf6', panda: cream, penguin: '#364663',
};
const sphere = new THREE.SphereGeometry(1, 24, 16);
const materials = new Map();

// Shared curved strokes sit on the face, so they turn and tumble with the animal.
function stroke(points, radius = .024) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return new THREE.TubeGeometry(curve, points.length * 3, radius, 7);
}
const marks = {
  angry: stroke([[-.104, .043], [0, .092], [.115, .144]], .027),
  squeeze: stroke([[.092, .086], [-.072, 0], [.092, -.086]], .029),
  happy: stroke([[-.096, -.016], [0, .072], [.096, -.016]], .027),
  smug: stroke([[-.1, .035], [0, .006], [.104, .015]], .027),
  sad: stroke([[-.11, .05], [0, -.022], [.108, -.035]], .026),
  dizzy: stroke(Array.from({ length: 29 }, (_, i) => {
    const r = .012 + i * .00465;
    return [Math.cos(i * .39) * r, Math.sin(i * .39) * r];
  }), .018),
};
const darkStroke = new THREE.MeshBasicMaterial({ color: '#302037' });
const paleStroke = new THREE.MeshBasicMaterial({ color: '#fffae6' });

function part(parent, geometry, color, x, y, z) {
  if (!materials.has(color)) {
    materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .8 }));
  }
  const mesh = new THREE.Mesh(geometry, materials.get(color));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function crown() {
  const hat = new THREE.Group();

  // Five rounded tips on a continuous, hollow band.
  const gold = '#ffb714';
  const band = new THREE.CylinderGeometry(.49, .39, .45, 80, 1, true);
  const vertices = band.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    if (vertices.getY(i) < 0) continue;
    const a = Math.atan2(vertices.getX(i), vertices.getZ(i));
    vertices.setY(i, .225 - .115 * (1 - Math.cos(5 * a)));
  }
  band.computeVertexNormals();
  const shell = part(hat, band, gold, 0, .225, 0);
  shell.material.side = THREE.DoubleSide;
  shell.material.roughness = .42;
  part(hat, new THREE.TorusGeometry(.402, .046, 12, 48), gold, 0, .04, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5;
    part(hat, sphere, gold, .49 * Math.sin(a), .45, .49 * Math.cos(a)).scale.setScalar(.067);
  }
  part(hat, sphere, '#ff5341', 0, .22, .447).scale.set(.087, .105, .05);
  return hat;
}

export function animal(kind) {
  const root = new THREE.Group();
  const color = fur[kind];
  const ball = (shade, x, y, z, w, h, d, roll = 0) => {
    const shape = part(root, sphere, shade, x, y, z);
    shape.scale.set(w, h, d);
    shape.rotation.z = roll;
    return shape;
  };
  const pair = draw => { draw(-1); draw(1); };
  const scarf = shade => {
    ball(shade, 0, -.29, 0, .713, .105, .613);
    ball(shade, -.68, -.27, -.1, .31, .095, .1, -.16);
  };

  ball(color, 0, 0, 0, .74, .765, .64);
  const running = ['bear', 'puppy', 'duck', 'pig'].includes(kind);
  const paw = ['duck', 'penguin'].includes(kind) ? orange : kind === 'panda' ? ink : color;
  const limbs = [];
  const footing = new THREE.Vector3();
  pair(s => {
    const step = running ? s : -s;
    const foot = ball(paw, s * .265, -.664, .04 + step * .29, .166, .144, .226);
    foot.rotation.x = step * -.4;
    const raised = kind === 'panda' || (running && s === -1);
    const arm = ball(kind === 'panda' ? ink : color, s * .705, raised ? .014 : -.18,
      -.2 * step, .148, .274, .153, s * (raised ? -1.02 : .84));
    limbs.push({ s, foot, arm });
  });

  switch (kind) {
    case 'pig':
      pair(s => {
        ball(color, s * .45, .54, .02, .168, .234, .131, s * .55);
        ball('#fe7b8c', s * .47, .59, .11, .09, .125, .052, s * .55);
      });
      ball('#fc8294', 0, -.044, .632, .178, .107, .084);
      pair(s => ball('#b9516a', s * .065, -.04, .711, .021, .035, .012));
      ball('#9766cc', -.11, .735, 0, .41, .129, .352, .17);
      ball('#8651c5', -.14, .85, 0, .056, .055, .056);
      break;
    case 'cat':
      pair(s => {
        const ear = part(root, new THREE.ConeGeometry(.222, .5, 24), color, s * .456, .618, 0);
        ear.rotation.z = -s * .29;
        ear.scale.z = .78;
        ball(cream, s * .08, -.045, .63, .106, .087, .042);
      });
      ball(ink, 0, .02, .669, .049, .034, .03);
      scarf('#369f90');
      break;
    case 'bear':
      pair(s => {
        ball(color, s * .488, .53, -.03, .218, .21, .16);
        ball('#8c5037', s * .505, .557, .09, .105, .103, .048);
        ball(s > 0 ? '#7acc55' : '#42b37d', s * .114, .88, 0, .178, .077, .079, s * .62);
      });
      ball(cream, 0, -.052, .619, .191, .146, .078);
      ball(ink, 0, .011, .694, .075, .053, .037);
      break;
    case 'puppy':
      pair(s => ball('#a75a32', s * .62, .325, .04, .2, .361, .174, s * .5));
      ball(cream, 0, -.057, .621, .23, .144, .106);
      ball(ink, 0, .015, .72, .082, .058, .045);
      scarf('#4389ed');
      break;
    case 'duck':
      ball(orange, 0, -.052, .658, .2, .074, .16);
      scarf(coral);
      break;
    case 'rabbit':
      pair(s => {
        ball(color, s * .244, .909, -.035, .148, .438, .15, -s * .185);
        ball('#ffb4b3', s * .249, .969, .062, .075, .294, .054, -s * .185);
      });
      ball(coral, 0, .423, 0, .659, .1, .573);
      ball('#d8797f', 0, -.004, .647, .045, .033, .025);
      break;
    case 'panda':
      pair(s => {
        ball(ink, s * .5, .51, 0, .207, .206, .148);
        const patch = ball('#453c46', s * .258, .087, .593, .149, .186, .04, -s * .55);
        patch.rotateY(s * .27);
        ball('#f57984', s * .114, -.292, .61, .13, .09, .057, s * .25);
      });
      ball('#d7486a', 0, -.294, .658, .064, .064, .059);
      ball(ink, 0, -.044, .644, .06, .043, .03);
      break;
    case 'penguin':
      ball(cream, 0, -.143, .415, .54, .519, .294);
      ball(orange, 0, -.031, .708, .126, .065, .081);
      ball('#78c7ec', 0, .479, 0, .617, .127, .55);
      pair(s => {
        ball('#fff3d6', s * .174, .51, .47, .182, .131, .088);
        ball('#589acd', s * .174, .519, .51, .14, .099, .068);
      });
      break;
  }
  const eyes = [];
  pair(s => {
    const z = { penguin: .651, panda: .63 }[kind] ?? .602;
    const pupil = ball('#251f2a', s * .239, .095, z, .047, .065, .039);
    const white = ball(cream, s * .239, .095, z, .103, .124, .04);
    const mark = new THREE.Mesh(marks.happy, kind === 'panda' ? paleStroke : darkStroke);
    mark.position.set(s * .239, .095, z + .046);
    mark.rotation.set(-.12, s * .31, 0, 'YXZ');
    mark.scale.x = s;
    root.add(mark);
    mark.visible = white.visible = false;
    let cheek;
    if (kind !== 'panda' && kind !== 'penguin') {
      cheek = ball('#ff9692', s * .364, -.017, .555, .071, .036, .017);
      cheek.rotation.y = s * .46;
    }
    const tear = ball('#58cfff', s * .26, 0, z + .035, .049, .14, .058);
    tear.visible = false;
    eyes.push({ pupil, mark, cheek, white, z, tear });
  });
  function express(mood, age) {
    for (const { pupil, mark, cheek, white, z, tear } of eyes) {
      tear.visible = mood === 'sad';
      if (tear.visible) {
        const drop = .145 + .047 * Math.sin(age * 16 + tear.position.x * 6);
        tear.scale.y = drop;
        tear.position.y = .035 - drop;
      }
      const panic = mood === 'panic';
      white.visible = panic;
      pupil.visible = panic || mood === 'angry' || mood === 'neutral';
      pupil.position.z = z + (panic ? .051 : 0);
      pupil.scale.y = mood === 'neutral' ? .065 : .045;
      mark.visible = !!marks[mood];
      if (mark.visible) mark.geometry = marks[mood];
      mark.rotation.z = mood === 'dizzy' ? age * 17 : 0;
      if (cheek) cheek.scale.set(.071, mood === 'neutral' ? .036 : .052, .017);
    }
  }
  function run(phase, energy, celebrate, tussle) {
    for (const { s, foot, arm } of limbs) {
      const step = s * Math.sin(phase) * energy;
      foot.position.x = s * .265;
      foot.rotation.z = 0;
      foot.position.z = .04 + step * .32;
      foot.position.y = -.666 + Math.abs(step) * .09;
      foot.rotation.x = -step * .62;
      const swat = s * Math.sin(phase * 2.7) * tussle;
      arm.position.x = s * .705;
      arm.position.z = -.34 * step + .27 * tussle;
      arm.position.y = -.13 + step * .16 + celebrate * .32 + .2 * tussle + swat * .18;
      arm.rotation.z = s * (.62 + .73 * step - celebrate * 1.5 + swat * 1.3);
    }
  }
  // Reach with the paw or hook a foot on the side facing the other runner.
  function reach(side, event, blend) {
    const { foot, arm } = limbs[side < 0 ? 0 : 1];
    if (event.type === 'tangle') {
      // Meet at the same point on the ground even on opposite running strides.
      const hook = event.side === side;
      footing.set(event.x + (hook ? 0 : .22 * event.side), .31, event.z + .25);
      foot.position.lerp(root.worldToLocal(footing), blend);
      foot.rotation.z = side * (hook ? 1.24 : .4) * blend;
    } else {
      arm.position.x += side * .16 * blend;
      arm.position.z += (.27 - arm.position.z) * blend;
      arm.rotation.z += (side * 1.54 - arm.rotation.z) * blend;
    }
  }
  function react(action, phase, blend) {
    for (const { s, foot, arm } of limbs) {
      const wave = Math.sin(phase) * s;
      let lift, angle, kick = 0;
      if (action === 'dance') {
        lift = .16 + wave * .34;
        angle = -1.36 + wave * 1.16;
        kick = Math.max(0, -wave);
      } else if (action === 'boo') {
        lift = .23 + .18 * Math.sin(phase * 2);
        angle = -.65 + wave * .85;
      } else if (action === 'cry') {
        lift = -.2 + .08 * wave;
        angle = .25 + .22 * wave;
      } else {
        lift = -.08 + .25 * wave;
        angle = .76 + .4 * wave;
        kick = Math.max(0, wave);
      }
      arm.position.y += (lift - arm.position.y) * blend;
      arm.rotation.z += (angle * s - arm.rotation.z) * blend;
      foot.position.y += kick * .19 * blend;
      foot.position.z += kick * .42 * blend;
      foot.rotation.x -= kick * .9 * blend;
    }
  }
  return { model: root, run, express, react, reach };
}
