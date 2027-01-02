import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync, deflateSync } from "node:zlib";

const assets = path.dirname(fileURLToPath(import.meta.url));
const input = fs.readFileSync(path.join(assets, "task-cinematic-source.png"));
const width = input.readUInt32BE(16), height = input.readUInt32BE(20);
const channels = input[25] === 2 ? 3 : input[25] === 6 ? 4 : 0;
if (input[24] !== 8 || !channels || input[28]) throw Error("Expected a non-interlaced 8-bit RGB or RGBA PNG");
const parts = [];
for (let p = 8; p < input.length;) {
  const n = input.readUInt32BE(p);
  if (input.toString("ascii", p + 4, p + 8) === "IDAT") parts.push(input.subarray(p + 8, p + 8 + n));
  p += n + 12;
}
const raw = inflateSync(Buffer.concat(parts)), stride = width * channels;
const pixels = Buffer.alloc(stride * height);
function paeth(a, b, c) {
  const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c);
  return x <= y && x <= z ? a : y <= z ? b : c;
}
for (let y = 0; y < height; y++) {
  const filter = raw[y * (stride + 1)];
  for (let x = 0; x < stride; x++) {
    const i = y * stride + x, a = x >= channels ? pixels[i - channels] : 0;
    const b = y ? pixels[i - stride] : 0, c = y && x >= channels ? pixels[i - stride - channels] : 0;
    pixels[i] = (raw[y * (stride + 1) + 1 + x] + [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter]) & 255;
  }
}

// Find separate objects against the nearly black matte in the supplied image.
const size = width * height, labels = new Int32Array(size), queue = new Int32Array(size);
const objects = [];
for (let i = 0; i < size; i++) {
  const p = i * channels;
  if (Math.max(pixels[p], pixels[p + 1], pixels[p + 2]) < 32) labels[i] = -1;
}
for (let i = 0; i < size; i++) {
  if (labels[i]) continue;
  const id = objects.length + 1;
  let first = 0, last = 0, left = width, top = height, right = 0, bottom = 0;
  labels[i] = id; queue[last++] = i;
  while (first < last) {
    const n = queue[first++], x = n % width, y = Math.floor(n / width);
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    for (const next of [x ? n - 1 : -1, x + 1 < width ? n + 1 : -1, y ? n - width : -1, y + 1 < height ? n + width : -1]) {
      if (next >= 0 && !labels[next]) { labels[next] = id; queue[last++] = next; }
    }
  }
  objects.push({ id, area: last, left, top, right, bottom });
}
if (process.argv.includes("--inspect")) {
  console.log({ width, height, corner: [...pixels.subarray(0, channels)], objects: objects.filter(o => o.area > 1000).sort((a,b) => b.area-a.area) });
}

// Keep the original artwork pixels. Separate the objects only so they can move independently.
const boxes = {
  progress: [158, 160, 466, 454], chart: [873, 185, 1149, 433],
  checklist: [124, 499, 238, 612], bell: [1098, 438, 1218, 557],
  profile: [1019, 571, 1233, 743],
};
const cupOutline = [[222,951],[240,940],[301,936],[322,944],[331,958],[352,958],[370,970],
  [375,990],[369,1012],[349,1033],[329,1040],[324,1063],[315,1078],[289,1083],[246,1082],[226,1072],[219,1050]];
const laptopOutline = [[757,770],[1180,763],[1193,770],[1188,790],[1102,1058],[1097,1070],[1080,1077],
  [679,1095],[655,1092],[500,1042],[496,1026],[541,1016],[664,1027],[737,794]];
function inside(x, y, points) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i], [bx, by] = points[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}
function layerAt(x, y, r, g, b) {
  for (const [name, [l, t, right, bottom]] of Object.entries(boxes)) {
    if (x >= l && x < right && y >= t && y < bottom) return name;
  }
  if (x < 340 && y > 650 && y < 945 && g > r * .98 && g > b * 1.15) return "plant";
  if (x >= 65 && x <= 218 && y >= 907 && y <= 1078) return "plant";
  if (inside(x, y, cupOutline) && r >= b - 10 && r >= g - 8) return "cup";
  if ((inside(x, y, laptopOutline) && (y >= 1025 || (b - r < 35 && r - g < 18)))
    || (x >= 230 && x <= 615 && y >= 1081 && y <= 1205)
    || (x >= 1080 && y >= 1067 && y <= 1129)) return "desk";
  return "scene";
}
const names = ["scene", "desk", "plant", "cup", ...Object.keys(boxes)];
const layers = Object.fromEntries(names.map(name => [name, { data: Buffer.alloc(size * 4), l: width, t: height, r: 0, b: 0 }]));
const maxAt = i => Math.max(pixels[i * channels], pixels[i * channels + 1], pixels[i * channels + 2]);
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  const i = y * width + x, p = i * channels, r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
  const max = Math.max(r, g, b);
  if (max <= 8) continue; // Remove the black matte.
  let alpha = channels === 4 ? pixels[p + 3] / 255 : 1;
  if (max < 32) {
    let edge = false;
    for (let dy = -2; dy <= 2 && !edge; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < height && maxAt(i + dy * width + dx) <= 8) { edge = true; break; }
    }
    if (edge) alpha *= (max - 8) / 24;
  }
  const layer = layers[layerAt(x, y, r, g, b)], q = i * 4;
  layer.data[q] = r; layer.data[q + 1] = g; layer.data[q + 2] = b; layer.data[q + 3] = Math.round(alpha * 255);
  layer.l = Math.min(layer.l, x); layer.t = Math.min(layer.t, y); layer.r = Math.max(layer.r, x); layer.b = Math.max(layer.b, y);
}
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function chunk(type, data) {
  const block = Buffer.concat([Buffer.from(type), data]); let crc = 0xffffffff;
  for (const byte of block) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  const out = Buffer.alloc(data.length + 12); out.writeUInt32BE(data.length); block.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, data.length + 8); return out;
}
const manifest = { width, height, layers: {} };
for (const [name, layer] of Object.entries(layers)) {
  const w = layer.r - layer.l + 1, h = layer.b - layer.t + 1;
  if (w <= 0 || h <= 0) throw Error(`Empty layer ${name}`);
  const scan = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const start = ((y + layer.t) * width + layer.l) * 4;
    layer.data.copy(scan, y * (w * 4 + 1) + 1, start, start + w * 4);
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(w); header.writeUInt32BE(h, 4); header[8] = 8; header[9] = 6;
  const file = `task-cinematic-${name}.png`;
  fs.writeFileSync(path.join(assets, file), Buffer.concat([input.subarray(0, 8), chunk("IHDR", header), chunk("IDAT", deflateSync(scan)), chunk("IEND", Buffer.alloc(0))]));
  manifest.layers[name] = { file, x: layer.l, y: layer.t, width: w, height: h };
}
fs.writeFileSync(path.join(assets, "task-cinematic-layers.json"), JSON.stringify(manifest, null, 2) + "\n");
