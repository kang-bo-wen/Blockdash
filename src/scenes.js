export const sceneArt = {
  sky: { accent: '#a9fff1', rail: '#ffe4ac', coin: '#ffe27a', heart: '#ff9ba7', debris: '#8bdbab' },
  advanced: { accent: '#70f6f1', rail: '#e08bae', coin: '#ffd85d', heart: '#ff70ad', debris: '#c6b5eb' },
  deep: { accent: '#7dffe4', rail: '#56b7af', coin: '#b3fff0', heart: '#ff9acb', debris: '#4cbaaf' },
  hard: { accent: '#d7bbff', rail: '#ae8ad8', coin: '#efccff', heart: '#ff839b', debris: '#b197ce' }
};

const noise = n => (Math.sin(n * 91.17) * 15019 % 1 + 1) % 1;

function shape(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

export function paintBackdrop(ctx, key, height) {
  const colors = {
    sky: ['#252f65', '#528cb1', '#eab691'],
    deep: ['#205075', '#102c52', '#080f2c'],
    hard: ['#120e2b', '#342451', '#100e26']
  }[key];
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  colors.forEach((color, i) => gradient.addColorStop(i / 2, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 360, height);
  if (key === 'sky') {
    ctx.fillStyle = '#ffe3a8';
    ctx.beginPath();
    ctx.arc(268, height * .34, Math.min(31, height * .23), 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 27; i++) {
      const x = Math.round(noise(i + 3) * 380) - 14;
      const y = Math.round((.16 + noise(i + 45) * .72) * height);
      const w = 14 + Math.round(noise(i + 72) * 49);
      ctx.fillStyle = i % 2 ? '#d8cbe56b' : '#ffe6ca56';
      ctx.fillRect(x, y, w, 3);
      ctx.fillRect(x + 6, y - 3, Math.max(5, w - 18), 3);
      ctx.fillRect(x + 14, y - 6, Math.max(3, w - 33), 3);
    }
    for (let i = 0; i < 12; i++) {
      const x = i * 36 - 18;
      const y = height * (.53 + noise(i + 73) * .36);
      const w = 17 + noise(i + 90) * 34;
      shape(ctx, '#647198', [[x, y], [x + w, y], [x + w * .71, y + 12], [x + w * .47, y + 25], [x + w * .2, y + 14]]);
      ctx.fillStyle = '#a7dbc7';
      ctx.fillRect(x, y - 2, w, 3);
      if (i % 3 === 0) {
        ctx.fillStyle = '#a5e4e69a';
        ctx.fillRect(x + w * .75, y + 2, 1, 19);
      }
    }
  } else if (key === 'deep') {
    for (let i = 0; i < 7; i++) {
      const x = 11 + i * 57;
      shape(ctx, '#8ffff011', [[x, 0], [x + 12, 0], [x + 53, height * .84], [x + 33, height * .70]]);
    }
    for (let i = 0; i < 75; i++) {
      const x = Math.round(noise(i + 6) * 359);
      const y = Math.round(noise(i + 221) * height);
      ctx.fillStyle = i % 5 ? '#71d1d971' : '#a9fff2aa';
      ctx.fillRect(x, y, i % 5 ? 1 : 2, 1);
    }
    for (let i = 0; i < 44; i++) {
      const x = i * 9 - 8;
      const length = 6 + noise(i + 180) * height * .32;
      ctx.fillStyle = i % 3 ? '#103d52' : '#1c5a65';
      ctx.fillRect(x, height - length, 2, length);
      ctx.fillRect(x - 4, height - length * .72, 7, 2);
      ctx.fillRect(x + 1, height - length * .54, 7, 2);
    }
  } else {
    for (let i = 0; i < 115; i++) {
      const x = Math.round(noise(i + 100) * 359);
      const y = Math.round(noise(i + 250) * height);
      ctx.fillStyle = ['#ba91d3', '#8f9dd5', '#e8dafc'][i % 3];
      ctx.fillRect(x, y, i % 13 ? 1 : 2, 1);
    }
    ctx.save();
    ctx.translate(269, height * .34);
    ctx.rotate(-.30);
    ctx.strokeStyle = '#c49ad27a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#775c9f';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f0c1e2aa';
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 12, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
}

const coralBranches = [
    [[8, 15], [7, 11], [7, 7], [8, 4], [8, 1]],
    [[7, 11], [5, 9], [3, 7], [2, 4]],
    [[5, 9], [4, 6], [5, 4]],
    [[8, 13], [10, 10], [13, 8], [14, 4]],
    [[10, 10], [11, 7], [10, 5]],
    [[13, 8], [15, 7], [15, 6]]
];
const coralThickness = index => index === 0 ? 2.6 : index % 2 ? 1.8 : 1.35;
const coralVariant = (w, h) => Math.floor(w * 13 + h * 7) % 3;

export function overlapsCoral(block, x, y, halfWidth, halfHeight) {
  const { width, height } = block;
  const mirror = coralVariant(width, height) === 1;
  const localX = (x - block.x) * 16 / width;
  const localY = (y - block.y + height / 2) * 16 / height;
  const centerX = mirror ? 16 - localX : localX;
  const padX = halfWidth * 16 / width;
  const padY = halfHeight * 16 / height;
  if (localY + padY >= 13 && localY - padY <= 16 &&
      centerX + padX >= 1 && centerX - padX <= 15) return true;
  return coralBranches.some((branch, index) => {
    const radius = (coralThickness(index) + .65) / 2;
    return branch.some(([bx, by], i) => {
      if (!i) return false;
      const [ax, ay] = branch[i - 1];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let step = 0; step <= steps; step++) {
        const t = step / steps;
        const dx = Math.max(0, Math.abs(ax + (bx - ax) * t - centerX) - padX);
        const dy = Math.max(0, Math.abs(ay + (by - ay) * t - localY) - padY);
        if (dx * dx + dy * dy <= radius * radius) return true;
      }
      return false;
    });
  });
}

function paintCoral(ctx, w, h) {
  const variant = coralVariant(w, h);
  const [shade, base, light] = [
    ['#663858', '#d96d9e', '#ffc0bf'],
    ['#463a68', '#a478d2', '#eac0ff'],
    ['#823c56', '#e68a90', '#ffd4a7']
  ][variant];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (variant === 1) {
    ctx.translate(16, 0);
    ctx.scale(-1, 1);
  }
  for (const [index, branch] of coralBranches.entries()) {
    ctx.beginPath();
    ctx.moveTo(...branch[0]);
    for (const point of branch.slice(1)) ctx.lineTo(...point);
    const thickness = coralThickness(index);
    ctx.strokeStyle = shade;
    ctx.lineWidth = thickness + .65;
    ctx.stroke();
    ctx.strokeStyle = base;
    ctx.lineWidth = thickness;
    ctx.stroke();
    const [x, y] = branch.at(-1);
    ctx.fillStyle = light;
    ctx.fillRect(Math.floor(x) - .5, Math.floor(y) - .5, 1, 1);
  }
  shape(ctx, '#21465f', [[0, 14], [2, 12], [5, 12], [7, 14], [10, 13], [13, 12], [16, 14], [15, 16], [1, 16]]);
  shape(ctx, '#477589', [[1, 14], [3, 12], [5, 12], [7, 14], [4, 14], [3, 15]]);
  ctx.fillStyle = '#8ac7b3';
  ctx.fillRect(10, 14, 2, .7);
  ctx.fillRect(4, 15, 1, .65);
}

export function paintObstacle(ctx, key, block) {
  const { x, y, width: w, height: h } = block;
  const top = y - h / 2;
  ctx.save();
  ctx.translate(x, top);
  ctx.scale(w / 16, h / 16);
  if (key === 'sky') {
    shape(ctx, '#736488', [[0, 0], [16, 0], [16, 9], [13, 12], [11, 12], [11, 16], [5, 16], [3, 11], [0, 8]]);
    shape(ctx, '#9b87a0', [[1, 3], [9, 3], [11, 8], [8, 12], [5, 10], [2, 8]]);
    ctx.fillStyle = '#629b86';
    ctx.fillRect(0, 1, 16, 4);
    ctx.fillStyle = '#bce9aa';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(2, 2, 2, 3);
    ctx.fillRect(10, 2, 2, 2);
  } else if (key === 'deep') {
    paintCoral(ctx, w, h);
  } else {
    shape(ctx, '#675578', [[2, 0], [12, 0], [16, 4], [16, 12], [13, 16], [4, 16], [0, 12], [0, 5]]);
    shape(ctx, '#aa92bb', [[2, 2], [10, 1], [14, 5], [11, 8], [4, 7], [1, 10], [1, 5]]);
    ctx.fillStyle = '#4b3e64';
    ctx.fillRect(8, 9, 5, 3);
    ctx.fillRect(9, 8, 3, 5);
    ctx.fillStyle = '#d6b9d9';
    ctx.fillRect(4, 2, 4, 1);
    ctx.fillRect(2, 10, 2, 2);
  }
  ctx.restore();
}

export function paintPickup(ctx, key, item, heart) {
  const art = sceneArt[key];
  const pulse = 1.18 + Math.sin(item.spin * .65) * .07;
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(pulse, pulse);
  const color = heart ? art.heart : art.coin;
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
  halo.addColorStop(0, color + '72');
  halo.addColorStop(1, color + '00');
  ctx.fillStyle = halo;
  ctx.fillRect(-24, -24, 48, 48);
  ctx.shadowBlur = 16;
  ctx.shadowColor = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  if (key === 'deep') {
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.stroke();
  } else if (key === 'sky' || key === 'hard') {
    const corners = [[-9, -12], [9, -12], [13, -7], [13, 7], [9, 12], [-9, 12], [-13, 7], [-13, -7]];
    ctx.beginPath();
    ctx.moveTo(...corners[0]);
    for (const corner of corners.slice(1)) ctx.lineTo(...corner);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.strokeRect(-13, -12, 26, 24);
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#151329b8';
  ctx.fillRect(-10, -9, 20, 18);
  if (heart) {
    const rows = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
    rows.forEach((row, y) => [...row].forEach((pixel, x) => {
      if (pixel === '0') return;
      ctx.fillStyle = y === 1 && (x === 1 || x === 4) ? '#fff5fa' : y > 3 ? '#d34b81' : color;
      ctx.fillRect(-7 + x * 2, -6 + y * 2, 2, 2);
    }));
  } else if (key === 'deep') {
    ctx.fillStyle = '#4eaaa9';
    ctx.fillRect(-7, -4, 14, 9);
    ctx.fillStyle = color;
    ctx.fillRect(-5, -6, 10, 10);
    ctx.fillRect(-3, -8, 6, 14);
    ctx.fillStyle = '#efffff';
    ctx.fillRect(-4, -5, 4, 3);
  } else if (key === 'hard') {
    shape(ctx, color, [[0, -8], [7, -1], [4, 7], [-4, 7], [-7, -1]]);
    shape(ctx, '#ffffffa0', [[0, -6], [2, 0], [-3, 4], [-5, 0]]);
  } else {
    const width = 5 + Math.abs(Math.cos(item.spin * .45)) * 3;
    shape(ctx, '#ab672f', [[-width, -5], [-width + 3, -8], [width - 2, -8], [width, -5], [width, 5], [width - 3, 8], [-width + 2, 8], [-width, 5]]);
    shape(ctx, color, [[-width + 1, -5], [-width + 3, -7], [width - 3, -7], [width - 1, -5], [width - 1, 4], [width - 3, 6], [-width + 3, 6], [-width + 1, 4]]);
    ctx.fillStyle = '#b27632';
    ctx.fillRect(-2, -4, 4, 8);
    ctx.fillStyle = '#fff4bb';
    ctx.fillRect(-1, -4, 2, 7);
    ctx.fillRect(-width + 2, -4, 1, 5);
  }
  ctx.globalAlpha *= .65 + Math.sin(item.spin) * .32;
  ctx.fillStyle = '#fff3fa';
  const sparkleX = 13 + Math.sin(item.spin * .45) * 3;
  ctx.fillRect(sparkleX, -14, 2, 8);
  ctx.fillRect(sparkleX - 3, -11, 8, 2);
  ctx.fillRect(-16, 9, 3, 3);
  ctx.restore();
}
