// Draw comic marks in the same 1600 × 900 projection as the name tags.
// All motion is a function of the hit time, including when the camera is dragged.
const clamp = n => Math.max(0, Math.min(1, n));

function star(ctx, x, y, radius, tips, rotation, color) {
  ctx.beginPath();
  for (let i = 0; i < tips * 2; i++) {
    const angle = rotation + i * Math.PI / tips;
    const r = i % 2 ? radius * .46 : radius;
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
}

function windUp(ctx, defender, challenger, side, age, angry) {
  const rush = clamp((age + .42) / .28);
  ctx.globalAlpha = clamp(rush * 3);
  ctx.save();
  ctx.translate(challenger.x, challenger.y);
  ctx.scale(side, 1);
  ctx.strokeStyle = 'white';
  for (let i = -1; i <= 1; i++) {
    const x = 87 + 10 * Math.sin(age * 36 + i);
    ctx.beginPath();
    ctx.moveTo(x, 16 + i * 16);
    ctx.lineTo(x + (i ? 40 : 80) * rush, 23 + i * 19);
    ctx.lineWidth = i ? 4 : 6;
    ctx.stroke();
  }
  // Four red corners make a little popping vein on the challenger.
  ctx.translate(62, -58);
  ctx.rotate(.18 + .15 * Math.sin(age * 39));
  for (let i = 0; angry && i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(5, -17);
    ctx.quadraticCurveTo(5, -5, 17, -5);
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.lineWidth = 5.4;
    ctx.strokeStyle = '#ff4745';
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(defender.x, defender.y);
  ctx.scale(-side, 1);
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(71 + rush * 21 + i * 8, -57 + 30 * i - 12 * rush);
    ctx.rotate(.9 + i * .5);
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(-5, 1, -18, -15, 0, -16);
    ctx.bezierCurveTo(18, -15, 5, 1, 0, 12);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.fillStyle = '#58c6fa';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function impact(ctx, x, y, age, side, word) {
  const t = clamp(age / .4);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 1 - t ** 3;
  // Scalloped puffs split outwards at foot level, below both faces.
  for (let i = -4; i <= 4; i++) {
    const px = i * (18 + 25 * t);
    const py = 65 + Math.cos(i * 2.7 + age * 23) * 13 - 37 * t * Math.abs(i / 4);
    const r = (27 + 6 * Math.sin(i * 17)) * (1 - t * t);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, 2 * Math.PI);
    ctx.fillStyle = '#fffdf5';
    ctx.fill();
  }
  if (age < .19) {
    ctx.save();
    ctx.translate(0, 14);
    ctx.scale(.58, 1);
    const r = 90 * Math.sin(Math.PI * (.22 + .78 * age / .19));
    star(ctx, 0, 0, r, 9, side * age * 2, '#ff9843');
    star(ctx, 0, 0, r * .65, 7, -.43, '#fff469');
    ctx.restore();
  }
  if (age > .045) {
    ctx.translate(0, 95 - 30 * t);
    ctx.rotate(-side * .18);
    const scale = clamp((age - .045) * 16) * (1 + .23 * Math.sin(15 * age));
    ctx.scale(scale, scale);
    ctx.font = '1000 42px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 13;
    ctx.strokeText(word, 0, 0);
    ctx.strokeStyle = '#492e3b';
    ctx.lineWidth = 6;
    ctx.strokeText(word, 0, 0);
    ctx.fillStyle = '#ffda43';
    ctx.fillText(word, 0, 0);
  }
  ctx.restore();
}

function dizzyStars(ctx, head, age) {
  ctx.globalAlpha = clamp((.48 - age) * 11);
  for (let i = 0; i < 3; i++) {
    const angle = age * 13 + i * Math.PI * 2 / 3;
    star(ctx, head.x + 70 * Math.cos(angle), head.y - 76 + 17 * Math.sin(angle),
      14 + 4 * Math.sin(angle), 5, angle, '#ffbd19');
  }
}

function stumble(ctx, head, hat, age, side) {
  if (age < .06) {
    // Skidding feet leave two wobbly chalk trails.
    ctx.save();
    ctx.translate(head.x, head.y + 69);
    ctx.scale(-side, 1);
    ctx.globalAlpha = clamp((age + .42) * 6);
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 5;
    for (const y of [-8, 8]) {
      ctx.beginPath();
      for (let i = 0; i < 110; i++) ctx.lineTo(i, y + 5 * Math.sin(i * .11 + age * 33));
      ctx.stroke();
    }
    ctx.restore();
  }
  if (age > .05 && age < .45) impact(ctx, head.x - 24 * side, head.y - 7, age - .05, side, '꽈당!');
  if (age > .24) {
    const x = (1 + hat.x) * 800, y = (1 - hat.y) * 450;
    const scale = Math.sin((age - .24) / .41 * Math.PI);
    star(ctx, x - 74, y - 55, 16 * scale, 4, age * 5, '#ffbf28');
    star(ctx, x + 71, y - 25, 12 * scale, 4, -age * 5, '#ffe442');
  }
}

// Keep secondary knocks small and wordless: the large captions belong to the crown.
function sideImpact(ctx, heads, { a, b, age, type }) {
  if (age < 0) return;
  const low = type === 'tangle';
  const left = heads[a], right = heads[b];
  if (age < .14) {
    const size = 26 * Math.sin(Math.PI * (.2 + age / .175));
    star(ctx, (left.x + right.x) / 2, (left.y + right.y) / 2 + (low ? 59 : 8),
      size, 6, age * 4, low ? '#ff996a' : '#72ccdf');
  }
  for (const i of low ? [a, b] : [b]) {
    const t = clamp((age - (low ? .11 : .04)) / .26);
    if (!t || t === 1) continue;
    const { x, y } = heads[i];
    const sign = Math.sign(x - heads[i === a ? b : a].x);
    ctx.globalAlpha = Math.sin(t * Math.PI);
    ctx.fillStyle = '#fffdf5';
    for (let step = 0; step < 3; step++) {
      ctx.beginPath();
      ctx.arc(x + sign * (48 + 48 * t + step * 15), y + 61 - step * t * 20,
        (16 - step * 3) * (1 - t * .5), 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}

export function drawFight(ctx, heads, duel, hat, scuffle) {
  ctx.clearRect(0, 0, 1600, 900);
  if (scuffle) {
    ctx.save();
    sideImpact(ctx, heads, scuffle);
    ctx.restore();
  }
  if (!duel) return;
  const { age, side, from, opponent, at, type } = duel;
  const a = heads[from], b = heads[opponent];
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (type === 'trip') {
    stumble(ctx, a, hat, age, side);
  } else if (age < 0) {
    windUp(ctx, a, b, side, age, type === 'steal');
    if (type === 'leap') {
      ctx.strokeStyle = '#ffffec';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(b.x + side * 100, b.y + 147);
      ctx.quadraticCurveTo(b.x + side * 135, b.y + 59, b.x + side * 80, b.y - 18);
      ctx.stroke();
    }
  } else {
    const word = type === 'crash' ? '쿵!' : type === 'leap' ? '홉!' : ['퐁!', '콩!', '퍽!'][Math.floor(at) % 3];
    if (age < .4) impact(ctx, (a.x + b.x) / 2, (a.y + b.y) / 2, age, side, word);
    if (age > .1) dizzyStars(ctx, a, age);
    if (age > .1 && type === 'crash') dizzyStars(ctx, b, age);
  }
  ctx.restore();
}

export function drawResult(ctx, heads, players, seconds) {
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha = clamp((seconds - .26) * 3);
  heads.forEach(({ x, y }, i) => {
    const action = players[i].reaction;
    const phase = seconds * (6 + i * .45) + i;
    const side = x < 800 ? -1 : 1;
    ctx.save();
    ctx.translate(x, y);
    if (action === 'dance') {
      // Alternating little confetti cannons on the two sides of the king.
      const palette = ['#ff6872', '#ffcb27', '#8864e7', '#21b9aa'];
      for (let j = 0; j < 20; j++) {
        const t = (seconds * .75 + .173 * j) % 1;
        const offset = (j % 2 ? 1 : -1) * (97 + (56 + j % 5 * 22) * t);
        ctx.save();
        ctx.translate(offset, 56 - (188 + j % 4 * 30) * 4 * t * (1 - t));
        ctx.rotate(phase + j);
        ctx.fillStyle = palette[j % palette.length];
        ctx.fillRect(-4, -9, 8, 18 * Math.sin(t * Math.PI));
        ctx.restore();
      }
    } else if (action === 'boo') {
      ctx.translate(-side * 89, -43 - Math.sin(phase * 2) * 6);
      ctx.rotate(-.18 * side);
      ctx.textAlign = 'center';
      ctx.font = '900 28px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#fff';
      ctx.strokeText('우우~', 0, 0);
      ctx.fillStyle = '#bd4049';
      ctx.fillText('우우~', 0, 0);
    } else if (action === 'cry') {
      for (const sign of [-1, 1]) {
        const t = (seconds * 2 + i * .13 + sign * .16) % 1;
        ctx.beginPath();
        ctx.ellipse(sign * (63 + t * 42), 12 + 66 * t * t - 35 * t, 6, 11, sign * .9, 0, Math.PI * 2);
        ctx.fillStyle = '#49baff';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
    } else if (action === 'slump') {
      ctx.translate(side * 64, -62);
      ctx.strokeStyle = '#4c475e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let j = 0; j < 62; j++) {
        ctx.lineTo(Math.cos(j * .56 + phase) * 17 + j * .49 - 14,
          Math.sin(j * .73 + phase) * 11 + Math.cos(j * .37) * 6);
      }
      ctx.stroke();
    }
    ctx.restore();
  });
  ctx.restore();
}
