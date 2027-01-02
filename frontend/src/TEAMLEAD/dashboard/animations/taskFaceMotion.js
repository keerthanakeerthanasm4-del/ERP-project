// The face patch uses only pixels from the supplied illustration. The original
// artwork remains underneath, with a feathered edge around the small warp.
const patch = { x: 462, y: 225, width: 390, height: 425 };
const eyes = [{ x: 646, y: 485, rx: 32, ry: 23 }, { x: 765, y: 486, rx: 26, ry: 22 }];
export { patch as taskFacePatch };

const smooth = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };

export function createTaskFaceRenderer(canvas, image, scene) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return () => {};
  const w = canvas.width, h = canvas.height, sx = w / patch.width, sy = h / patch.height;
  ctx.drawImage(image, patch.x - scene.x, patch.y - scene.y, patch.width, patch.height, 0, 0, w, h);
  const original = ctx.getImageData(0, 0, w, h).data;
  const output = ctx.createImageData(w, h), dest = output.data;
  const mask = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = patch.x + x / sx, py = patch.y + y / sy;
    const radius = Math.hypot((px - 658) / 193, (py - 433) / 207);
    mask[y * w + x] = 1 - smooth((radius - .78) / .22);
  }
  function sample(x, y, channel) {
    x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(h - 1.001, y));
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, i = (iy * w + ix) * 4 + channel;
    return (original[i] * (1 - fx) + original[i + 4] * fx) * (1 - fy)
      + (original[i + w * 4] * (1 - fx) + original[i + w * 4 + 4] * fx) * fy;
  }
  let last = 0;
  ctx.clearRect(0, 0, w, h);
  return ({ gaze, blink }, force = false) => {
    const now = performance.now();
    if (!force && now - last < 30) return;
    last = now;
    if (gaze < .001 && blink < .001) { ctx.clearRect(0, 0, w, h); return; }
    const angle = gaze * .009, cos = Math.cos(angle), sin = Math.sin(angle);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const index = y * w + x, weight = mask[index], d = index * 4;
      if (weight < .001) { dest[d + 3] = 0; continue; }
      const px = patch.x + x / sx, py = patch.y + y / sy;
      let qx = 658 + (px - 658) * cos + (py - 608) * sin;
      let qy = 608 - (px - 658) * sin + (py - 608) * cos;
      for (const eye of eyes) {
        const r = Math.hypot((qx - eye.x) / eye.rx, (qy - eye.y) / eye.ry);
        if (r > 1.2) continue;
        const eyeWeight = 1 - smooth((r - .65) / .55);
        qy -= gaze * 3.2 * eyeWeight;
        if (blink > 0) {
          const open = 1 - blink * .98, center = eye.y + blink * 3;
          const dy = qy - center;
          const compressed = Math.abs(dy) < eye.ry * open;
          const lidY = compressed ? eye.y + dy / open : eye.y - eye.ry - 3 + Math.max(0, dy + eye.ry) * .08;
          qy += (lidY - qy) * eyeWeight * blink;
        }
      }
      const ix = (qx - patch.x) * sx, iy = (qy - patch.y) * sy;
      for (let c = 0; c < 3; c++) dest[d + c] = sample(ix, iy, c);
      dest[d + 3] = Math.round(sample(ix, iy, 3) * weight);
    }
    ctx.putImageData(output, 0, 0);
    if (blink > .72) {
      ctx.save(); ctx.scale(sx, sy); ctx.translate(-patch.x, -patch.y);
      ctx.strokeStyle = `rgba(76,43,37,${(blink - .72) * 1.5})`; ctx.lineWidth = 1.8; ctx.lineCap = "round";
      for (const eye of eyes) {
        ctx.beginPath(); ctx.moveTo(eye.x - eye.rx * .72, eye.y + 3);
        ctx.quadraticCurveTo(eye.x, eye.y + 10, eye.x + eye.rx * .72, eye.y + 3); ctx.stroke();
      }
      ctx.restore();
    }
  };
}
