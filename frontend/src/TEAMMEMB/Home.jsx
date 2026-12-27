import Tasks from "./Tasks.jsx";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, Bell, ChevronDown, CircleAlert, CircleCheck, ClipboardList,
  Clock3, FolderOpen, History, House, ListChecks, Menu, Moon, Sun,
  UserRound, UsersRound,
} from "lucide-react";
import "./Home.css";

// Self-contained Home artwork and colour mode.
const artColor = hex => hex;
const artRgba = (r, g, b, a) => `rgba(${r},${g},${b},${a})`;
function useNexusMode() {
  const [mode, update] = useState(() => {
    let value = "dark";
    try { value = localStorage.getItem("nexus-theme") === "marigold" ? "light" : "dark"; } catch { /* Storage unavailable. */ }
    document.documentElement.dataset.nexusMode = value;
    return value;
  });
  useEffect(() => {
    const sync = () => update(document.documentElement.dataset.nexusMode || "dark");
    window.addEventListener("team-member-theme", sync);
    return () => window.removeEventListener("team-member-theme", sync);
  }, []);
  return mode;
}
function setNexusMode(mode) {
  document.documentElement.dataset.nexusMode = mode;
  const value = mode === "light" ? "marigold" : "lumen";
  try { localStorage.setItem("nexus-theme", value); } catch { /* Storage unavailable. */ }
  window.dispatchEvent(new Event("team-member-theme"));
  window.dispatchEvent(new StorageEvent("storage", { key: "nexus-theme", newValue: value }));
}

const navigation = [
  { label: "Home", icon: House },
  { label: "Task", icon: ClipboardList },
  { label: "Submission History", icon: History },
  { label: "Checklist", icon: ListChecks },
  { label: "Profile", icon: UserRound },
];


function NexusTree() {
  const nodes = [[659,160,43],[479,230,40],[836,230,40],[338,344,39],
    [977,344,39],[247,498,39],[1068,498,39],[521,425,39],
    [794,425,39],[317,642,39],[997,642,39]];
  const branch = "M350 383 Q362 455 435 500 Q599 574 598 681 V729 Q598 843 488 843 H362 M291 498 H434 M521 464 V550 M350 614 Q424 508 520 550 M490 843 Q438 881 432 923 M659 788 Q651 850 583 890 Q534 923 534 967";
  return (
    <svg viewBox="185 95 950 935" className="tm-tree" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="23" strokeLinecap="round" strokeLinejoin="round">
        <path d="M659 203 V1005 M509 259 L659 410 L805 259"/>
        <path d={branch}/>
        <path d={branch} transform="translate(1316 0) scale(-1 1)"/>
        {nodes.map(([cx,cy,r]) => <circle key={cx + "-" + cy} cx={cx} cy={cy} r={r}/>)}
      </g>
    </svg>
  );
}

// Small lit meshes drawn with an orthographic-style perspective camera.
// Coordinates are in object space, with Y up and Z towards the viewer.
function face(mesh, points, color) {
  mesh.push({ points, color });
}

function box(mesh, x, y, z, w, h, d, colors) {
  if (w > 15 && d > 10) {
    const radius = Math.min(4,w/8,d/8);
    const bevel = Math.min(1.3,h/3);
    function ring(level, inset) {
      const points = [];
      const hw = w/2-inset, hd = d/2-inset, r = Math.max(.5,radius-inset);
      const corners = [[hw-r,hd-r,0],[-hw+r,hd-r,Math.PI/2],
        [-hw+r,-hd+r,Math.PI],[hw-r,-hd+r,Math.PI*1.5]];
      for (const [cx,cz,angle] of corners) {
        for (let i = 0; i <= 4; i++) {
          const a = angle+i*Math.PI/8;
          points.push([x+cx+Math.cos(a)*r,level,z+cz+Math.sin(a)*r]);
        }
      }
      return points;
    }
    const rings = [ring(y-h/2,bevel),ring(y-h/2+bevel,0),
      ring(y+h/2-bevel,0),ring(y+h/2,bevel)];
    face(mesh,rings[0],colors[2]);
    for (let j = 0; j < rings.length-1; j++) {
      for (let i = 0; i < rings[j].length; i++) {
        const n = (i+1)%rings[j].length;
        face(mesh,[rings[j][i],rings[j][n],rings[j+1][n],rings[j+1][i]],j === 2 ? colors[0] : colors[2]);
      }
    }
    face(mesh,rings[3],colors[0]);
    return;
  }
  const a = x-w/2, b = x+w/2, c = y-h/2, e = y+h/2, f = z-d/2, g = z+d/2;
  const p = [[a,c,f],[b,c,f],[b,e,f],[a,e,f],[a,c,g],[b,c,g],[b,e,g],[a,e,g]];
  const sides = [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]];
  sides.forEach((indices, i) => face(mesh, indices.map(n => p[n]), colors[i === 3 ? 0 : i === 1 ? 1 : 2]));
}

function tube(mesh, y, radius, height, color, segments = 20, endRadius = radius) {
  const lower = [], upper = [];
  for (let i = 0; i < segments; i++) {
    const a = i * Math.PI * 2 / segments;
    lower.push([Math.cos(a)*radius, y-height/2, Math.sin(a)*radius]);
    upper.push([Math.cos(a)*endRadius, y+height/2, Math.sin(a)*endRadius]);
  }
  face(mesh, lower, color);
  face(mesh, upper, color);
  for (let i = 0; i < segments; i++) {
    const j = (i+1)%segments;
    face(mesh, [lower[i],lower[j],upper[j],upper[i]], color);
  }
}

function makeLaptop() {
  const m = [];
  box(m, 0, 0, 0, 100, 5, 65, [artColor("#a9bdf3"),artColor("#8798cf"),artColor("#52638d")]);
  box(m, 0, -3, 0, 94, 1.5, 61, [artColor("#62749e"),artColor("#435478"),artColor("#354565")]);
  box(m, 0, 2.8, -7, 83, 1, 33, [artColor("#293a5b"),artColor("#334767"),artColor("#334767")]);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 13; c++) {
      box(m, -37+c*6.15, 3.6, -20+r*6.1, 4.9, .8, 4.5,
        [artColor("#556889"),artColor("#344462"),artColor("#263653")]);
    }
  }
  box(m, 0, 3, 20, 29, .5, 13, [artColor("#849ac7"),artColor("#758ab7"),artColor("#61759e")]);
  // The display leans back from the hinge. Its details share the same plane.
  const screenPoint = (x,y,z = 0) => [x, 3+y, -29-y*.23+z];
  const screenFace = (coords, color, z = 0) => face(m, coords.map(([x,y]) => screenPoint(x,y,z)), color);
  const rectangle = (x,y,w,h,color,z) => screenFace([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],color,z);
  function roundedScreen(x,y,w,h,r) {
    const points = [];
    const corners = [[x+w-r,y+h-r,0],[x+r,y+h-r,Math.PI/2],
      [x+r,y+r,Math.PI],[x+w-r,y+r,Math.PI*1.5]];
    for (const [cx,cy,a] of corners) {
      for (let i = 0; i <= 4; i++) {
        const t = a+i*Math.PI/8;
        points.push([cx+r*Math.cos(t),cy+r*Math.sin(t)]);
      }
    }
    return points;
  }
  const lid = roundedScreen(-49,0,98,59,4);
  screenFace(lid,artColor("#9aaee1"));
  lid.forEach(([x,y],i) => {
    const [xx,yy] = lid[(i+1)%lid.length];
    face(m,[screenPoint(x,y),screenPoint(xx,yy),screenPoint(xx,yy,-2),screenPoint(x,y,-2)],artColor("#53668e"));
  });
  screenFace(roundedScreen(-47,2,94,55,3),artColor("#263655"),.4);
  screenFace(roundedScreen(-44,5,88,49,2),artColor("#172943"),.8);
  rectangle(-40,48,77,1,artColor("#6786ac"),1);
  rectangle(-39,41,25,2,artColor("#8fbbdf"),1);
  for (let i = 0; i < 5; i++) {
    rectangle(-39,34-i*5, 13+(i%3)*6, 1.6, i === 2 ? artColor("#f39aab") : artColor("#779dc9"),1);
  }
  // Code brackets on the right-hand editor pane.
  rectangle(1,8,1,36,artColor("#415979"),1);
  screenFace([[13,25],[20,31],[22,29],[17,25],[22,21],[20,19]],artColor("#92c5eb"),1);
  screenFace([[34,25],[27,31],[25,29],[30,25],[25,21],[27,19]],artColor("#92c5eb"),1);
  screenFace([[24,34],[26,34],[22,16],[20,16]],artColor("#f0a0b4"),1);
  rectangle(9,39,25,1.5,artColor("#779dc9"),1);
  rectangle(9,12,24,1.5,artColor("#779dc9"),1);
  return m;
}

function makeCap() {
  const m = [];
  tube(m, 0, 20, 15, artColor("#455f91"), 32, 22);
  tube(m, -7, 20, 2, artColor("#8299d4"), 32);
  const top = [[-38,9,0],[0,9,-31],[38,9,0],[0,9,31]];
  const bottom = top.map(([x,y,z]) => [x,y-3,z]);
  const peak = [0,10.5,0];
  top.forEach((p,i) => face(m,[p,top[(i+1)%4],peak],artColor("#849ce4")));
  face(m, bottom, artColor("#465b94"));
  top.forEach((p,i) => face(m,[p,top[(i+1)%4],bottom[(i+1)%4],bottom[i]],artColor("#596eb0")));
  tube(m, 11, 3, 2, artColor("#536897"), 12);
  // The tassel swings around its attachment point.
  const tasselStart = m.length;
  face(m, [[0,12,0],[27,12,9],[28,11,9],[0,11,0]], artColor("#f3a3b0"));
  face(m, [[27,12,9],[29,12,9],[31,-7,10],[29,-7,10]], artColor("#f4859d"));
  const fringe = [];
  tube(fringe, -9, 2, 7, artColor("#f294a7"), 12, 3);
  fringe.forEach(p => face(m,p.points.map(([x,y,z]) => [x+30,y,z+10]),p.color));
  m.slice(tasselStart).forEach(p => { p.tassel = true; });
  return m;
}

function makeBook(cover) {
  const m = [];
  box(m, 0, -2, 0, 66, 2.5, 43, [cover,cover,artColor("#536d9a")]);
  // Curved leaves rise gently from the spine, with visible page edges.
  for (const side of [-1,1]) {
    const height = t => 2 + 5*Math.sin(Math.PI*t) + 2*t;
    for (let i = 0; i < 8; i++) {
      const t = i/8, u = (i+1)/8;
      const x = side*t*31, xx = side*u*31;
      face(m, [[x,height(t),-20],[xx,height(u),-20],[xx,height(u),20],[x,height(t),20]], artColor("#dce4f7"));
      face(m, [[x,-.5,20],[xx,-.5,20],[xx,height(u),20],[x,height(t),20]], artColor("#a4b6da"));
      face(m, [[x,-.5,-20],[xx,-.5,-20],[xx,height(u),-20],[x,height(t),-20]], artColor("#a4b6da"));
      if (i > 1 && i < 7) {
        for (let row = 0; row < 5; row++) {
          const z = -13+row*6;
          face(m, [[x,height(t)+.12,z],[xx,height(u)+.12,z],[xx,height(u)+.12,z+.6],[x,height(t)+.12,z+.6]], artColor("#9dafd2"));
        }
      }
    }
  }
  return m;
}

function makeTurningPage() {
  const m = [];
  for (let i = 0; i < 8; i++) {
    const x = i*29/8, xx = (i+1)*29/8;
    face(m, [[x,0,-19],[xx,0,-19],[xx,0,19],[x,0,19]], artColor("#e5e4f4"));
  }
  for (let i = 0; i < 6; i++) {
    const z = -13+i*5;
    for (let j = 1; j < 7; j++) {
      const x = j*29/8, xx = (j+1)*29/8;
      face(m, [[x,.18,z],[xx,.18,z],[xx,.18,z+.55],[x,.18,z+.55]], artColor("#a5b6d5"));
    }
  }
  return m;
}

function turnPage(mesh, angle) {
  return mesh.map(({points,color}) => ({
    color,
    points: points.map(([x,y,z]) => {
      const t = x/29;
      const bend = angle + Math.sin(Math.PI*t)*Math.sin(angle)*.22;
      const c = Math.cos(bend), s = Math.sin(bend);
      return [x*c-y*s, 3+x*s+y*c, z];
    }),
  }));
}

function makeScreenGlint(position) {
  const m = [];
  const x = -40+position*65;
  const point = (u,v) => [u,3+v,-29-v*.23+.92];
  face(m,[point(x,7),point(x+3,7),point(Math.min(42,x+15),51),point(Math.min(39,x+12),51)],artColor("#263b55"));
  return m;
}

function makePencil() {
  const m = [];
  tube(m, 0, 2.8, 34, artColor("#92a9e4"), 6);
  tube(m, 17.5, 3, 3, artColor("#b6c5e7"), 12);
  tube(m, 20.5, 2.8, 3, artColor("#ef96ad"), 12);
  tube(m, -20, .6, 6, artColor("#e0c5b5"), 6, 2.8);
  tube(m, -23.4, .1, 2, artColor("#334363"), 6, .7);
  return m;
}

function makeChip() {
  const m = [];
  box(m,0,0,0,39,4,39,[artColor("#427c91"),artColor("#355e76"),artColor("#29465e")]);
  for (let i = 0; i < 7; i++) {
    const p = -12+i*4;
    box(m,p,1,-21,1.8,1.5,6,[artColor("#e4b2a9"),artColor("#b97e88"),artColor("#986d80")]);
    box(m,p,1,21,1.8,1.5,6,[artColor("#e4b2a9"),artColor("#b97e88"),artColor("#986d80")]);
    box(m,-21,1,p,6,1.5,1.8,[artColor("#e4b2a9"),artColor("#b97e88"),artColor("#986d80")]);
    box(m,21,1,p,6,1.5,1.8,[artColor("#e4b2a9"),artColor("#b97e88"),artColor("#986d80")]);
  }
  box(m,0,3.5,0,25,3,25,[artColor("#718ec3"),artColor("#405887"),artColor("#354a72")]);
  box(m,0,5.5,0,19,1.5,19,[artColor("#263d61"),artColor("#344b70"),artColor("#293e60")]);
  // Etched circuit traces on the chip surface.
  for (let i = 0; i < 3; i++) {
    const z = -5+i*5;
    face(m,[[-7,6.4,z],[-2,6.4,z],[-2,6.4,z+.7],[-7,6.4,z+.7]],artColor("#92d8dd"));
    face(m,[[2,6.4,z],[7,6.4,z],[7,6.4,z+.7],[2,6.4,z+.7]],artColor("#92d8dd"));
  }
  face(m,[[-1.5,6.5,-6],[1.5,6.5,-6],[1.5,6.5,6],[-1.5,6.5,6]],artColor("#ef9eb6"));
  return m;
}

function makeDatabase() {
  const m = [];
  // Three stacked disks, with separation grooves and status lights.
  for (let i = 0; i < 3; i++) {
    const y = -12+i*11;
    tube(m,y,14,8,artColor("#7199d4"),32);
    tube(m,y+3.7,14.4,1.2,artColor("#a1b9ec"),32);
    tube(m,y-3.5,13.7,1,artColor("#445e91"),32);
    face(m,[[5,y-1.2,13.3],[8,y-1.2,12.3],[8,y+1.2,12.3],[5,y+1.2,13.3]],artColor("#a1e4d6"));
  }
  tube(m,15,10,1,artColor("#526f9e"),32);
  tube(m,15.6,7,.5,artColor("#91ace0"),32);
  return m;
}

function makeDiploma() {
  const m = [];
  tube(m, 0, 6, 45, artColor("#d9dff2"), 24);
  tube(m, -22.6, 4.5, .4, artColor("#a2afd1"), 24);
  tube(m, -22.9, 2.8, .4, artColor("#687da8"), 24);
  tube(m, 0, 6.5, 5, artColor("#ed8da7"), 24);
  face(m, [[-2,2,6],[2,2,6],[8,-10,10],[3,-8,10]], artColor("#f39bae"));
  face(m, [[-2,2,6],[1,2,6],[-5,-10,10],[-9,-12,10]], artColor("#d86d94"));
  return m;
}

function makeCheck() {
  const m = [];
  box(m, 0, 0, 0, 23, 23, 3, [artColor("#55719f"),artColor("#425e89"),artColor("#334b72")]);
  face(m, [[-8,0,1.7],[-5,3,1.7],[1,-3,1.7],[-2,-6,1.7]], artColor("#ff9dae"));
  face(m, [[-2,-6,1.7],[-5,-3,1.7],[6,9,1.7],[9,6,1.7]], artColor("#ff9dae"));
  return m;
}

function rotatePoint([x,y,z], ax, ay, az) {
  let c = Math.cos(ax), s = Math.sin(ax);
  [y,z] = [y*c-z*s,y*s+z*c];
  c = Math.cos(ay); s = Math.sin(ay);
  [x,z] = [x*c+z*s,-x*s+z*c];
  c = Math.cos(az); s = Math.sin(az);
  return [x*c-y*s,x*s+y*c,z];
}

function createMeshRenderer(sceneWidth = 520) {
  const surface = document.createElement("canvas");
  const resolution = 1.5;
  const width = Math.round(sceneWidth*resolution), height = Math.round(230*resolution);
  surface.width = width;
  surface.height = height;
  const context = surface.getContext("2d");
  const image = context.createImageData(width,height);
  const pixels = image.data;
  const depth = new Float32Array(width*height);

  // Rasterize with a depth buffer so keys, page edges and screen details
  // correctly hide behind nearer surfaces as the objects turn.
  function triangle(a,b,c,r,g,blue,centerX,centerY) {
    const area = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if (Math.abs(area) < .001) return;
    const minX = Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));
    const maxX = Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0])));
    const minY = Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));
    const maxY = Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    const inv = 1/area;
    const uX = (c[1]-a[1])*inv;
    const vX = -(b[1]-a[1])*inv;
    for (let y = minY; y <= maxY; y++) {
      let u = ((minX+.5-a[0])*(c[1]-a[1])-(y+.5-a[1])*(c[0]-a[0]))*inv;
      let v = ((b[0]-a[0])*(y+.5-a[1])-(b[1]-a[1])*(minX+.5-a[0]))*inv;
      let index = y*width+minX;
      for (let x = minX; x <= maxX; x++,index++,u+=uX,v+=vX) {
        if (u < 0 || v < 0 || u+v > 1) continue;
        const z = a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
        if (z <= depth[index]) continue;
        depth[index] = z;
        const offset = index*4;
        const dx = (x-centerX)/220, dy = (y-centerY)/180;
        const sheen = Math.max(0,1-Math.abs(dx+dy*.65+.35)*3)*7;
        const brightness = Math.max(.8,Math.min(1.15,1.01-dx*.065-dy*.08));
        pixels[offset] = r*brightness+sheen;
        pixels[offset+1] = g*brightness+sheen;
        pixels[offset+2] = blue*brightness+sheen*1.3;
        pixels[offset+3] = 255;
      }
    }
  }
  return {
    resolution, triangle,
    clear() { pixels.fill(0); depth.fill(0); },
    paint(ctx) { context.putImageData(image,0,0); ctx.drawImage(surface,0,0,sceneWidth,230); },
  };
}

function drawMesh(renderer, mesh, cx, cy, angles, scale = 1, swing = 0, paintColor = color => color, neutralLight = false) {
  for (const {points,color,tassel} of mesh) {
    const p = points.map(v => {
      let [x,y,z] = v;
      if (tassel && swing) {
        const dx = x-27, dy = y-12, c = Math.cos(swing), s = Math.sin(swing);
        x = 27+dx*c-dy*s;
        y = 12+dx*s+dy*c;
      }
      return rotatePoint([x*scale,y*scale,z*scale], ...angles);
    });
    const a = p[1].map((n,i) => n-p[0][i]), b = p[2].map((n,i) => n-p[0][i]);
    const normal = [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const len = Math.hypot(...normal) || 1;
    const sign = normal[2] < 0 ? -1 : 1;
    const light = Math.max(0, sign*(-.35*normal[0]+.55*normal[1]+.76*normal[2])/len);
    const value = parseInt(paintColor(color).slice(1),16);
    const spec = Math.pow(Math.max(0,sign*(-.2*normal[0]+.3*normal[1]+.93*normal[2])/len),20)*32;
    const rim = Math.pow(1-Math.abs(normal[2])/len,2)*12;
    const shade = .53 + .53*light;
    const rgb = [value>>16, (value>>8)&255, value&255].map((n,i) =>
      Math.min(255,Math.round(n*shade+spec+rim*(neutralLight ? 1 : [.8,.9,1.5][i]))));
    const projected = p.map(([x,y,z]) => {
      const k = 750/(750-z);
      return [(cx+x*k)*renderer.resolution,(cy-y*k)*renderer.resolution,1/(750-z)];
    });
    for (let i = 1; i < projected.length-1; i++) {
      renderer.triangle(projected[0],projected[i],projected[i+1],...rgb,cx*renderer.resolution,cy*renderer.resolution);
    }
  }
}

function drawCircuitBackdrop(ctx, width, time, paint = color => color) {
  const spread = width/520;
  ctx.save();
  // Perspective grid fades into the banner behind the objects.
  const grid = ctx.createLinearGradient(0,120,0,230);
  grid.addColorStop(0,paint(artRgba(144,177,252,0)));
  grid.addColorStop(.58,paint(artRgba(144,177,252,.13)));
  grid.addColorStop(1,paint(artRgba(144,177,252,0)));
  ctx.strokeStyle = grid;
  ctx.lineWidth = .7;
  ctx.beginPath();
  for (let i = -8; i <= 20; i++) {
    ctx.moveTo(width*.52,113);
    ctx.lineTo(width*i/12,230);
  }
  for (const y of [132,143,156,171,188,208,230]) {
    ctx.moveTo(0,y);
    ctx.lineTo(width,y);
  }
  ctx.stroke();

  // Fine circuit routes link the chip, editor and database visually.
  const routes = [
    [[298,72],[314,72],[326,60],[326,49],[340,35]],
    [[317,104],[337,104],[348,93],[367,93],[367,104]],
    [[367,126],[367,140],[384,157],[405,157]],
    [[148,108],[171,108],[183,120],[200,120]],
  ];
  for (let routeIndex = 0; routeIndex < routes.length; routeIndex++) {
    const points = routes[routeIndex].map(([x,y]) => [x*spread,y]);
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = paint(routeIndex%2 ? artRgba(183,155,221,.29) : artRgba(132,183,231,.29));
    ctx.lineWidth = 1;
    ctx.stroke();
    for (const [x,y] of [points[0],points[points.length-1]]) {
      ctx.beginPath();
      ctx.arc(x,y,2.2,0,Math.PI*2);
      ctx.stroke();
    }
    const lengths = points.slice(1).map(([x,y],i) => Math.hypot(x-points[i][0],y-points[i][1]));
    const total = lengths.reduce((sum,n) => sum+n,0);
    const phase = (time*.16+routeIndex*.23)%1;
    let distance = phase*total;
    for (let i = 0; i < lengths.length; i++) {
      if (distance > lengths[i]) { distance -= lengths[i]; continue; }
      const f = lengths[i] ? distance/lengths[i] : 0;
      const x = points[i][0]+(points[i+1][0]-points[i][0])*f;
      const y = points[i][1]+(points[i+1][1]-points[i][1])*f;
      const alpha = Math.sin(Math.PI*phase)*.8;
      const light = ctx.createRadialGradient(x,y,0,x,y,7);
      light.addColorStop(0,paint(artRgba(164,222,255,alpha)));
      light.addColorStop(.3,paint(artRgba(144,177,252,(alpha*.4))));
      light.addColorStop(1,paint(artRgba(144,177,252,0)));
      ctx.fillStyle = light;
      ctx.fillRect(x-7,y-7,14,14);
      break;
    }
  }
  ctx.restore();
}

function BannerArtwork({ variant = "home", theme }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    const taskColors = {
      paper: "fffdf7 ffffff f5eee2 eee4d3 d8c6a8 edf2ff e5edff f2e7d5 dce8ff f5eaff",
      mid: "b58b32 d9b76b e5c477 ead4a5 b49a78 778ce0 7189f4 638dff 7796ff 4173ff 859aef",
      deep: "806080 9b789b",
      accent: "6257ef 4779ed a56cff a78bff 7c8dff 658cff 8d8bff 7350ff 94afff",
      pink: "f0a6df f483a4",
      glow: "a9caff 83baff 8bbaff",
    };
    const taskDetailColors = {
      lavender: "6257ef a56cff a78bff",
      coral: "b58b32 e5c477",
      coralpink: "d9b76b f0a6df",
      navy: "b49a78",
      surface: "806080",
      nav: "a684ae",
      base: "050a19",
      muted: "9b789b 9d7d9d",
    };
    const palette = variant === "task" ? getComputedStyle(canvas) : null;
    const taskPalette = Object.fromEntries([...Object.keys(taskColors), ...Object.keys(taskDetailColors), "contrast"].map(
      role => [role, palette?.getPropertyValue("--tm-task-art-" + role).trim()]
    ));
    function taskPaint(color) {
      const rgba = color.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/i);
      const hex = rgba
        ? rgba.slice(1, 4).map(n => Number(n).toString(16).padStart(2, "0")).join("")
        : color.replace("#", "").toLowerCase();
      const detailRole = Object.keys(taskDetailColors).find(key => taskDetailColors[key].split(" ").includes(hex));
      const role = detailRole || (hex === "ffffff" ? "contrast" : Object.keys(taskColors).find(key => taskColors[key].split(" ").includes(hex)) || "glow");
      const mapped = taskPalette[role];
      if (!mapped) return color;
      if (!rgba) return mapped;
      const channels = mapped.match(/[\da-f]{2}/gi)?.map(n => parseInt(n, 16));
      return channels?.length === 3 ? `rgba(${channels.join(",")},${rgba[4]})` : color;
    }
    const homeLight = variant === "home" && theme === "silver";
    const homeStyles = homeLight ? getComputedStyle(canvas) : null;
    const homePalette = homeLight ? Object.fromEntries(
      ["base", "nav", "raised", "text", "muted", "accent", "action", "soft"].map(
        key => [key, homeStyles.getPropertyValue("--n-" + key).trim()]
      )
    ) : null;
    function homeLightPaint(color) {
      const rgba = color.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/i);
      const hex = color.match(/^#([\da-f]{6})$/i);
      if (!homePalette || (!rgba && !hex)) return color;
      const [r, g, b] = rgba ? rgba.slice(1, 4).map(Number)
        : hex[1].match(/../g).map(channel => parseInt(channel, 16));
      const brightness = (r * .2126 + g * .7152 + b * .0722);
      const warm = r > g * 1.08 && r > b * .95;
      const role = warm ? (b > g ? "soft" : brightness > 170 ? "accent" : "action")
        : brightness > 205 ? "raised" : brightness > 175 ? "base" : brightness > 155 ? "nav"
        : brightness > 105 ? "muted" : "text";
      const mapped = homePalette[role];
      if (!mapped) return color;
      if (!rgba) return mapped;
      const channels = mapped.match(/[\da-f]{2}/gi)?.map(n => parseInt(n, 16));
      return channels?.length === 3 ? `rgba(${channels.join(",")},${rgba[4]})` : color;
    }
    const scenePaint = variant === "task" ? taskPaint : homeLight ? homeLightPaint : color => color;
    let sceneWidth = 520;
    let renderer = createMeshRenderer(sceneWidth);
    const meshes = {
      laptop: makeLaptop(), cap: makeCap(), book: makeBook(artColor("#819de4")),
      book2: makeBook(artColor("#ed91a9")), page: makeTurningPage(),
      pencil: makePencil(), diploma: makeDiploma(), check: makeCheck(),
      chip: makeChip(), database: makeDatabase(),
    };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, last = -100, start = 0, elapsed = 0;
    let pointerX = 0, pointerY = 0, targetX = 0, targetY = 0, visible = true;
    function onPointer(event) {
      const rect = canvas.getBoundingClientRect();
      targetX = ((event.clientX-rect.left)/rect.width-.5)*2;
      targetY = ((event.clientY-rect.top)/rect.height-.5)*2;
    }
    function onLeave() { targetX = 0; targetY = 0; }
    function resize() {
      // Measure the banner artwork container. Canvas backing dimensions must
      // never determine its CSS size, especially on high-DPI displays.
      const rect = canvas.parentElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1,Math.round(rect.width*dpr));
      const height = Math.max(1,Math.round(rect.height*dpr));
      const nextSceneWidth = Math.max(520,Math.min(1400,Math.round(rect.width/rect.height*230)));
      if (canvas.width === width && canvas.height === height && sceneWidth === nextSceneWidth) return;
      if (sceneWidth !== nextSceneWidth) {
        sceneWidth = nextSceneWidth;
        renderer = createMeshRenderer(sceneWidth);
      }
      canvas.width = width;
      canvas.height = height;
      draw(elapsed);
    }
    function draw(t) {
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const k = Math.min(canvas.width/sceneWidth,canvas.height/230);
      const spread = sceneWidth/520;
      ctx.setTransform(k,0,0,k,(canvas.width-sceneWidth*k)/2,(canvas.height-230*k)/2);
      drawCircuitBackdrop(ctx,sceneWidth,t,scenePaint);
      if (variant === "task") {
  const taskGlow = ctx.createRadialGradient(
    sceneWidth * .55, 115, 10,
    sceneWidth * .55, 115, 260
  );

  taskGlow.addColorStop(0, taskPaint("rgba(65,115,255,.18)"));
  taskGlow.addColorStop(.5, taskPaint("rgba(115,80,255,.12)"));
  taskGlow.addColorStop(1, taskPaint("rgba(65,115,255,0)"));

  ctx.fillStyle = taskGlow;
  ctx.fillRect(0, 0, sceneWidth, 260);
}
      // Stretch the ribbon and atmospheric lighting across the available
      // space while keeping the individual 3D objects in proportion.
      ctx.save();
      ctx.scale(spread,1);
      [[270,137,190,"145,157,245",.19],[410,65,100,"244,131,164",.12],
        [105,161,90,"125,175,246",.12]].forEach(([x,y,r,color,alpha]) => {
        const glow = ctx.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,scenePaint("rgba("+color+","+alpha+")"));
        glow.addColorStop(1,scenePaint("rgba("+color+",0)"));
        ctx.fillStyle = glow;
        ctx.fillRect(x-r,y-r,r*2,r*2);
      });
      // Layered highlights give the flowing ribbon a soft, folded surface.
      const wave = Math.sin(t*.5)*3;
      for (let band = 0; band < 17; band++) {
        const offset = (band-8)*.9;
        const ribbon = ctx.createLinearGradient(0,170,520,70);
const shine = .13+.22*Math.sin(band/16*Math.PI);

if (variant === "task") {
  ribbon.addColorStop(0,taskPaint("rgba(70,105,255,.04)"));
  ribbon.addColorStop(.34,taskPaint("rgba(65,145,255,"+shine+")"));
  ribbon.addColorStop(.57,taskPaint("rgba(120,95,255,"+shine+")"));
  ribbon.addColorStop(.8,taskPaint("rgba(170,110,255,"+shine+")"));
  ribbon.addColorStop(1,taskPaint("rgba(70,105,255,.04)"));
} else {
  ribbon.addColorStop(0,scenePaint("rgba(132,157,226,.04)"));
  ribbon.addColorStop(.34,scenePaint("rgba(133,170,239,"+shine+")"));
  ribbon.addColorStop(.57,scenePaint("rgba(188,159,226,"+shine+")"));
  ribbon.addColorStop(.8,scenePaint("rgba(244,131,164,"+shine+")"));
  ribbon.addColorStop(1,scenePaint("rgba(132,157,226,.04)"));
}
        ctx.beginPath();
        ctx.moveTo(-15,175+offset);
        ctx.bezierCurveTo(80,204+offset,110,112+offset+wave,205,148+offset);
        ctx.bezierCurveTo(314,193+offset+wave,370,172+offset,425,118+offset);
        ctx.bezierCurveTo(469,76+offset,492,77+offset,535,88+offset);
        ctx.strokeStyle = ribbon;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      if (homeLight && homePalette?.accent) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-15,175);
        ctx.bezierCurveTo(80,204,110,112+wave,205,148);
        ctx.bezierCurveTo(314,193+wave,370,172,425,118);
        ctx.bezierCurveTo(469,76,492,77,535,88);
        ctx.strokeStyle = homePalette.accent;
        ctx.globalAlpha = .65;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      const sin = Math.sin, cos = Math.cos;
      const chipLight = .15+.035*sin(t*1.7);
      const chipGlow = ctx.createRadialGradient(340,30,1,340,30,32);
      chipGlow.addColorStop(0,scenePaint(artRgba(126,216,223,chipLight)));
      chipGlow.addColorStop(1,scenePaint(artRgba(126,216,223,0)));
      ctx.fillStyle = chipGlow;
      ctx.fillRect(308,0,64,62);
      // A soft pool of light beneath the focal object.
      ctx.save();
      ctx.translate(267,196);
      ctx.scale(76,10);
      const pool = ctx.createRadialGradient(0,0,.1,0,0,1);
      pool.addColorStop(0,scenePaint(artRgba(143,174,255,.28)));
      pool.addColorStop(.55,scenePaint(artRgba(175,146,232,.12)));
      pool.addColorStop(1,scenePaint(artRgba(175,146,232,0)));
      ctx.fillStyle = pool;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
      // A small travelling highlight follows the ribbon.
      const travel = (t*.11)%1;
      const tx = travel*520;
      const ty = 155-48*travel+22*sin(travel*Math.PI*3);
      const glint = ctx.createRadialGradient(tx,ty,0,tx,ty,9);
      glint.addColorStop(0,scenePaint(artRgba(255,219,232,.85)));
      glint.addColorStop(.25,scenePaint(artRgba(244,153,186,.35)));
      glint.addColorStop(1,scenePaint(artRgba(244,153,186,0)));
      ctx.fillStyle = glint;
      ctx.fillRect(tx-9,ty-9,18,18);
      // Soft shadows anchor the objects to the illustrated space.
      [[100,192,39,6],[267,189,62,8],[143,82,30,5],[432,79,33,5]].forEach(([x,y,rx,ry]) => {
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(rx,ry);
        const shadow = ctx.createRadialGradient(0,0,0,0,0,1);
        shadow.addColorStop(0,scenePaint(artRgba(5,10,25,.45)));
        shadow.addColorStop(1,scenePaint(artRgba(5,10,25,0)));
        ctx.fillStyle = shadow;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();
      });
      ctx.restore();
      renderer.clear();
      // Pointer movement adds a restrained change of viewpoint.
      pointerX += (targetX-pointerX)*.045;
      pointerY += (targetY-pointerY)*.045;
      function place(mesh,x,y,angles,scale = 1,swing = 0,depth = 1) {
        const size = 1+Math.min(.2,(spread-1)*.18);
        drawMesh(renderer,mesh,x*spread+pointerX*depth*3,y+pointerY*depth*2,
          [angles[0]+pointerY*depth*.035,angles[1]+pointerX*depth*.055,angles[2]],scale*size,swing,
          homeLight ? homeLightPaint : undefined, homeLight);
      }
      function drawTaskObject(type, x, y, size, t, phase = 0) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.2 + phase) * 4);
  ctx.scale(size, size);

// Soft warm floating platform
ctx.save();
ctx.scale(1.25, .20);

const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 48);
glow.addColorStop(0, taskPaint("rgba(190,151,92,.28)"));
glow.addColorStop(.45, taskPaint("rgba(166,132,174,.13)"));
glow.addColorStop(1, taskPaint("rgba(166,132,174,0)"));

ctx.fillStyle = glow;
ctx.beginPath();
ctx.arc(0, 0, 48, 0, Math.PI * 2);
ctx.fill();
ctx.restore();

  // Animated blue-violet orbit ring
ctx.save();
ctx.rotate(t * .35 + phase);

ctx.strokeStyle = taskPaint("rgba(157,125,157,.38)");
ctx.lineWidth = 2;
ctx.beginPath();
ctx.ellipse(0, 24, 37, 9, -.12, 0, Math.PI * 2);
ctx.stroke();

// Orbiting light
ctx.fillStyle = taskPaint("#a9caff");
ctx.shadowColor = taskPaint("#638dff");
ctx.shadowBlur = 12;
ctx.beginPath();
ctx.arc(37, 24, 3, 0, Math.PI * 2);
ctx.fill();

ctx.restore();

  // Object shadow
  ctx.shadowColor = taskPaint("#b49a78");
ctx.shadowBlur = 9;
const blue = taskPaint("#b58b32");
const purple = taskPaint("#806080");
const light = taskPaint("#f5eee2");

  if (type === "checklist" || type === "calendar") {
    const g = ctx.createLinearGradient(-22, -30, 24, 30);
g.addColorStop(0, taskPaint("#fffdf7"));
g.addColorStop(.55, taskPaint("#eee4d3"));
g.addColorStop(1, taskPaint("#d8c6a8"));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-23, -31, 46, 59, 7);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = purple;
    ctx.lineWidth = 3;

    // Binding rings
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * 12, -30, 4, Math.PI, Math.PI * 2);
      ctx.stroke();
    }

    if (type === "checklist") {

      

  // Glowing completion badge
  ctx.save();
  ctx.fillStyle = taskPaint("#6257ef");
  ctx.shadowColor = taskPaint("#4779ed");
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(15, -23, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = taskPaint("#ffffff");
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(11, -23);
  ctx.lineTo(14, -20);
  ctx.lineTo(19, -26);
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = blue;
        ctx.beginPath();
        ctx.roundRect(-16, -15 + i * 14, 9, 9, 2);
        ctx.fill();

        ctx.strokeStyle = taskPaint("#ffffff");
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-14, -10 + i * 14);
        ctx.lineTo(-12, -7 + i * 14);
        ctx.lineTo(-8, -14 + i * 14);
        ctx.stroke();

        ctx.fillStyle = taskPaint("#778ce0");
        ctx.fillRect(0, -12 + i * 14, 15, 3);
      }
    } else {
      ctx.fillStyle = blue;
      ctx.font = "bold 25px Arial";
      ctx.textAlign = "center";
      ctx.fillText("✓", 0, 10);
      // Calendar date label
ctx.fillStyle = taskPaint("#6257ef");
ctx.font = "bold 9px Arial";
ctx.textAlign = "center";
ctx.fillText("DUE", 0, 23);
      // Calendar deadline indicator
ctx.fillStyle = taskPaint("#f0a6df");
ctx.shadowColor = taskPaint("#a56cff");
ctx.shadowBlur = 10;
ctx.beginPath();
ctx.arc(16, -20, 5, 0, Math.PI * 2);
ctx.fill();
ctx.shadowBlur = 0;
    }
  }
  if (type === "calendar") {
  // Floating deadline clock
  ctx.save();
  ctx.translate(27, 18);

  ctx.fillStyle = taskPaint("#edf2ff");
  ctx.shadowColor = taskPaint("#7796ff");
  ctx.shadowBlur = 12;

  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = taskPaint("#6257ef");
  ctx.lineWidth = 1.8;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -5);
  ctx.moveTo(0, 0);
  ctx.lineTo(4, 2);
  ctx.stroke();

  ctx.restore();
}
  if (type === "folder") {
    const g = ctx.createLinearGradient(-25, -15, 25, 25);
   g.addColorStop(0, taskPaint("#d9b76b"));
   g.addColorStop(1, taskPaint("#806080"));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-26, -18, 52, 39, 7);
    ctx.fill();
    // Submission document peeking out
ctx.fillStyle = taskPaint("#e5edff");
ctx.beginPath();
ctx.roundRect(-12, -12, 25, 27, 3);
ctx.fill();

ctx.fillStyle = taskPaint("#b58b32");
ctx.fillRect(-7, -6, 14, 2);
ctx.fillRect(-7, 0, 11, 2);
ctx.fillRect(-7, 6, 8, 2);

   ctx.fillStyle = taskPaint("#ead4a5");
    ctx.beginPath();
    ctx.roundRect(-22, -25, 25, 12, 4);
    ctx.fill();

    ctx.fillStyle = taskPaint("#ffffff");
    ctx.font = "bold 24px Arial";
    ctx.textAlign = "center";
    ctx.fillText("✓", 8, 10);
  }

  if (type === "chart") {
    const heights = [18, 29, 42];
    heights.forEach((h, i) => {
      const g = ctx.createLinearGradient(0, -h, 0, 0);
      g.addColorStop(0, taskPaint("#e5c477"));
      g.addColorStop(1, taskPaint("#806080"));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-24 + i * 18, -h, 12, h, 4);
      ctx.fill();
    });
    // Rising progress trend line
ctx.save();
ctx.strokeStyle = taskPaint("#ffffff");
ctx.lineWidth = 2.5;
ctx.shadowColor = taskPaint("#83baff");
ctx.shadowBlur = 8;

ctx.beginPath();
ctx.moveTo(-25, -8);
ctx.lineTo(-8, -19);
ctx.lineTo(8, -25);
ctx.lineTo(25, -43);
ctx.stroke();

// Progress points
[-25, -8, 8, 25].forEach((x, i) => {
  const y = [-8, -19, -25, -43][i];

  ctx.fillStyle = taskPaint("#dce8ff");
  ctx.beginPath();
  ctx.arc(x, y, 2.5, 0, Math.PI * 2);
  ctx.fill();
});

ctx.restore();
  }

  if (type === "target") {
    [23, 16, 9].forEach((r, i) => {
      ctx.beginPath();
      ctx.arc(0, -5, r, 0, Math.PI * 2);
      ctx.strokeStyle = i === 0 ? taskPaint("#b58b32") : i === 1 ? taskPaint("#9b789b") : taskPaint("#f2e7d5");
      ctx.lineWidth = 5;
      ctx.stroke();
    });
    ctx.fillStyle = taskPaint("#ffffff");
    ctx.beginPath();
    ctx.arc(0, -5, 3, 0, Math.PI * 2);
    ctx.fill();
    // Arrow hitting the target
ctx.save();
ctx.strokeStyle = taskPaint("#ffffff");
ctx.lineWidth = 2.5;
ctx.shadowColor = taskPaint("#8bbaff");
ctx.shadowBlur = 10;

ctx.beginPath();
ctx.moveTo(9, -14);
ctx.lineTo(23, -28);
ctx.stroke();

// Arrow head
ctx.beginPath();
ctx.moveTo(16, -28);
ctx.lineTo(23, -28);
ctx.lineTo(23, -21);
ctx.stroke();

ctx.restore();
  }

  if (type === "bell") {
    ctx.fillStyle = taskPaint("#7189f4");
    ctx.beginPath();
    ctx.arc(0, -8, 15, Math.PI, 0);
    ctx.lineTo(17, 12);
    ctx.lineTo(-17, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = taskPaint("#f5eee2");
    ctx.beginPath();
    ctx.arc(0, 13, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = taskPaint("#806080");
    ctx.beginPath();
    ctx.arc(13, -22, 5, 0, Math.PI * 2);
    ctx.fill();
    // Animated notification pulse
const pulse = 7 + Math.sin(t * 3) * 2;

ctx.strokeStyle = taskPaint("rgba(150,175,255,.75)");
ctx.lineWidth = 2;
ctx.shadowColor = taskPaint("#7c8dff");
ctx.shadowBlur = 10;

ctx.beginPath();
ctx.arc(13, -22, pulse, 0, Math.PI * 2);
ctx.stroke();

ctx.shadowBlur = 0;
  }

  if (type === "trophy") {
    ctx.fillStyle = taskPaint("#a78bff");
    ctx.beginPath();
    ctx.roundRect(-11, -23, 22, 31, 5);
    ctx.fill();
    ctx.strokeStyle = taskPaint("#9b789b");    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-14, -13, 10, -Math.PI / 2, Math.PI / 2);
    ctx.arc(14, -13, 10, Math.PI / 2, -Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = taskPaint("#f5eaff");
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "center";
    ctx.fillText("★", 0, -3);
    // Animated achievement sparkle
const trophyGlow = .5 + Math.sin(t * 2.5) * .3;

ctx.fillStyle = taskPaint("rgba(220,205,255," + trophyGlow + ")");
ctx.shadowColor = taskPaint("#a78bff");
ctx.shadowBlur = 16;

ctx.beginPath();
ctx.arc(17, -27, 3, 0, Math.PI * 2);
ctx.fill();

ctx.shadowBlur = 0;
    ctx.fillStyle = purple;
    ctx.fillRect(-5, 9, 10, 8);
    ctx.fillRect(-13, 17, 26, 4);
  }

  if (type === "plane") {
    ctx.fillStyle = taskPaint("#d9b76b");
    // Glowing submission trail
ctx.save();

const trail = ctx.createLinearGradient(-42, 8, -5, 8);
trail.addColorStop(0, taskPaint("rgba(100,110,255,0)"));
trail.addColorStop(1, taskPaint("rgba(120,190,255,.8)"));

ctx.strokeStyle = trail;
ctx.lineWidth = 3;
ctx.lineCap = "round";
ctx.shadowColor = taskPaint("#658cff");
ctx.shadowBlur = 10;

ctx.beginPath();
ctx.moveTo(-42, 12 + Math.sin(t * 3) * 2);
ctx.quadraticCurveTo(-24, 3, -9, 5);
ctx.stroke();

ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-25, -4);
    ctx.lineTo(26, -23);
    ctx.lineTo(9, 22);
    ctx.lineTo(2, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = taskPaint("#806080");
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2, 5);
    ctx.lineTo(26, -23);
    ctx.stroke();
  }

// Floating sparkle
ctx.fillStyle = taskPaint("rgba(178,190,255,.9)");
ctx.shadowColor = taskPaint("#8d8bff");
ctx.shadowBlur = 10;
ctx.beginPath();
ctx.arc(27, -28, 2 + Math.sin(t * 2 + phase), 0, Math.PI * 2);
ctx.fill();

ctx.restore();
}
      // Each object has its own motion and period.
      // Separate 3D scenes for Home and Task pages.
if (variant === "task") {

  // Main large task components
  drawTaskObject("checklist", sceneWidth * .10, 88, 1.4, t, 0);
  drawTaskObject("calendar", sceneWidth * .36, 72, 1.3, t, 1);
  drawTaskObject("folder", sceneWidth * .62, 88, 1.4, t, 2);
  drawTaskObject("chart", sceneWidth * .87, 78, 1.35, t, 3);

  // Smaller floating task accessories
  drawTaskObject("bell", sceneWidth * .22, 177, .82, t, 1);
  drawTaskObject("target", sceneWidth * .47, 180, .85, t, 2);
  drawTaskObject("trophy", sceneWidth * .72, 175, .82, t, 3);
  drawTaskObject("plane", sceneWidth * .94, 165, .82, t, 4);

} else {
  // ORIGINAL HOME ANIMATION — KEEP UNCHANGED
  const sin = Math.sin, cos = Math.cos;
  const smooth = n => {
    const v = Math.max(0, Math.min(1, n));
    return v * v * (3 - 2 * v);
  };

  place(meshes.check,48,103,[.15,.3,.12+sin(t*.8)*.04],1.18,0,.5);
  place(meshes.cap,144+3*sin(t*.45),54+2*cos(t*.6),[.48+sin(t*.7)*.07,-.3+sin(t*.45)*.22,-.12],1.3,sin(t*1.4)*.14,.8);
  place(meshes.chip,340,31,[.6,-.28+sin(t*.65)*.08,.12],.87,0,.7);
  place(meshes.database,367,111,[.5,-.2+sin(t*.5)*.06,-.1],1.02,0,.9);

  const bookCycle = t % 16;
  const turn = smooth((bookCycle-2)/2)*(1-smooth((bookCycle-5)/2));
  const secondTurn = smooth((bookCycle-9)/2)*(1-smooth((bookCycle-12)/2));
  const secondBookAngles = [.5,-.38+sin(t*.55)*.1,.15+sin(t*.55)*.05];

  place(meshes.book2,432,49,secondBookAngles,1.2,0,.7);
  place(turnPage(meshes.page,Math.PI*secondTurn),432,49,secondBookAngles,1.2,0,.7);

  const bookAngles = [.55+sin(t*.75)*.045,-.32,-.13+sin(t*.6)*.045];
  const bookX = 99+cos(t*.6)*1.5;

  place(meshes.book,bookX,169,bookAngles,1.28,0,1.1);
  place(turnPage(meshes.page,Math.PI*turn),bookX,169,bookAngles,1.28,0,1.1);

  const laptopAngles = [.47,-.32+sin(t*.35)*.065,-.12+sin(t*.5)*.018];

  place(meshes.laptop,267,147,laptopAngles,1.34,0,1);
  place(makeScreenGlint((1-cos(t*.8))/2),267,147,laptopAngles,1.34,0,1);
  place(meshes.diploma,395+2*sin(t*.65),186,[.55,-.2,1.06+sin(t*.65)*.1],1.25,0,.85);
  place(meshes.pencil,474,128,[.15,.2+sin(t*.9)*.4,-.52],1.35,0,.8);
}
      renderer.paint(ctx);
      [[28,49],[202,24],[355,38],[490,64],[456,186],[180,196]].forEach(([x,y],i) => {
        x *= spread;
        const r = 3.5+1.4*sin(t*1.5+i*1.7);
        const sparkle = ctx.createRadialGradient(x,y,0,x,y,r*3);
        if (variant === "task") {
  sparkle.addColorStop(0,taskPaint("rgba(115,155,255,.4)"));
  sparkle.addColorStop(1,taskPaint("rgba(115,155,255,0)"));
} else {
  sparkle.addColorStop(0,scenePaint("rgba(255,208,226,.35)"));
  sparkle.addColorStop(1,scenePaint("rgba(255,208,226,0)"));
}
ctx.fillStyle = sparkle;
        ctx.fillRect(x-r*3,y-r*3,r*6,r*6);
        ctx.fillStyle = variant === "task"
  ? taskPaint("rgba(160,170,255,"+(.55+.2*cos(t*1.5+i))+")")
  : scenePaint("rgba(247,188,211,"+(.55+.2*cos(t*1.5+i))+")");
        ctx.beginPath();
        ctx.moveTo(x,y-r*1.7); ctx.lineTo(x+r*.45,y-r*.45);
        ctx.lineTo(x+r*1.4,y); ctx.lineTo(x+r*.45,y+r*.45);
        ctx.lineTo(x,y+r*1.7); ctx.lineTo(x-r*.45,y+r*.45);
        ctx.lineTo(x-r*1.4,y); ctx.lineTo(x-r*.45,y-r*.45);
        ctx.closePath(); ctx.fill();
      });
    }
    function animate(now) {
      if (!visible || document.hidden) return;
      if (!start) start = now;
      if (now-last >= 32) {
        elapsed = (now-start)/1000;
        draw(elapsed);
        last = now;
      }
      frame = requestAnimationFrame(animate);
    }
    function updateMotion() {
      cancelAnimationFrame(frame);
      if (motion.matches) draw(0);
      else { start = 0; last = -100; frame = requestAnimationFrame(animate); }
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas.parentElement);
    function resume() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden && !motion.matches) {
        start = 0; last = -100; frame = requestAnimationFrame(animate);
      }
    }
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    });
    visibility.observe(canvas.parentElement);
    canvas.addEventListener("pointermove",onPointer);
    canvas.addEventListener("pointerleave",onLeave);
    document.addEventListener("visibilitychange",resume);
    resize();
    updateMotion();
    motion.addEventListener("change",updateMotion);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      canvas.removeEventListener("pointermove",onPointer);
      canvas.removeEventListener("pointerleave",onLeave);
      document.removeEventListener("visibilitychange",resume);
      motion.removeEventListener("change",updateMotion);
    };
  }, [variant, theme]);
  return <div className="tm-art" aria-hidden="true"><canvas ref={canvasRef}/></div>;
}

function TeamBanner({
  projectName,
  tagline = "Manage • Track • Collaborate • Succeed",
  artwork = "home",
  theme
}) {
  const bannerRef = useRef(null);
  const copyRef = useRef(null);
  const title = typeof projectName === "string" && projectName.trim()
    ? projectName.trim() : "Team Member Dashboard";

  useLayoutEffect(() => {
    const banner = bannerRef.current;
    const copy = copyRef.current;
    if (!banner || !copy) return;
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return;
    let active = true;
    function measure() {
      if (!active || !window.matchMedia("(min-width: 851px)").matches) return;
      const width = banner.clientWidth, height = banner.clientHeight;
      if (!width || !height) return;
      const padding = getComputedStyle(copy);
      const horizontal = parseFloat(padding.paddingLeft)+parseFloat(padding.paddingRight);
      const vertical = parseFloat(padding.paddingTop)+parseFloat(padding.paddingBottom);
      const compact = window.innerWidth <= 1100;
      const preferred = compact ? Math.min(30,Math.max(25,window.innerWidth*.027))
        : Math.min(48,Math.max(28,window.innerWidth*.03));
      function textWidth(text,size) {
        context.font = '600 '+size+'px Georgia, "Times New Roman", serif';
        return Math.max(0,context.measureText(text).width-Math.max(0,Array.from(text).length-1)*1.4);
      }
      function lines(text,limit,measureText) {
        let count = 1, line = "";
        for (const word of text.split(/\s+/)) {
          const candidate = line ? line+" "+word : word;
          if (measureText(candidate) <= limit) { line = candidate; continue; }
          if (line) { count++; line = ""; }
          for (const char of Array.from(word)) {
            if (line && measureText(line+char) > limit) { count++; line = ""; }
            line += char;
          }
        }
        return count;
      }
      const share = Math.min(62,Math.max(36,(textWidth(title,preferred)+horizontal+18)/width*100));
      const available = Math.max(40,width*share/100-horizontal);
      const tagline = copy.querySelector("p");
      const role = copy.querySelector(".tm-role");
      const tagStyle = getComputedStyle(tagline);
      context.font = tagStyle.fontStyle+" "+tagStyle.fontWeight+" "+tagStyle.fontSize+" "+tagStyle.fontFamily;
      const tagLines = lines(tagline.textContent,available,text => context.measureText(text).width);
      const tagHeight = tagLines*(parseFloat(tagStyle.lineHeight) || parseFloat(tagStyle.fontSize)*1.5);
      const roleHeight = role.getBoundingClientRect().height;
      const titleHeight = height-vertical-tagHeight-roleHeight-17;
      let size = preferred;
      while (size > 18) {
        const rows = lines(title,available,text => textWidth(text,size));
        if (rows <= 2 && rows*size*1.08 <= titleHeight) break;
        size -= 1;
      }
      banner.style.setProperty("--tm-copy-share",share+"%");
      banner.style.setProperty("--tm-title-size",size+"px");
    }
    const observer = new ResizeObserver(measure);
    observer.observe(banner);
    window.addEventListener("resize",measure);
    measure();
    document.fonts?.ready.then(measure);
    return () => { active = false; observer.disconnect(); window.removeEventListener("resize",measure); };
  }, [title]);

  return (
    <section className={"tm-banner" + (artwork === "task" ? " tm-banner-task" : "")} ref={bannerRef}>
      <div className="tm-banner-copy" ref={copyRef}>
        <h1 title={title}>{title}</h1>
<p>{tagline}</p>
        <span className="tm-role"><UsersRound size={21}/> Role: Team Member</span>
      </div>
      <BannerArtwork variant={artwork} theme={theme}/>
    </section>
  );
}
export function useTeamMemberTheme() {
  const mode = useNexusMode();
  return [mode === "light" ? "silver" : "dark", () => setNexusMode(mode === "dark" ? "light" : "dark")];
}

export function TeamMemberHeader({ theme, onToggleTheme, breadcrumb }) {
  const navigate = useNavigate();
  const ThemeIcon = theme === "dark" ? Moon : Sun;
  return <header className="tm-header">
    {breadcrumb && <div className="tm-breadcrumb">{breadcrumb}</div>}
    <div className="tm-header-controls">
      <button className="tm-icon-button" aria-label="Notifications coming soon" disabled><Bell size={24}/></button>
      <button className="tm-icon-button tm-theme-button" onClick={onToggleTheme}
        aria-label={theme === "dark" ? "Switch to Sun mode" : "Switch to Moon mode"}
        title={theme === "dark" ? "Switch to Sun mode" : "Switch to Moon mode"}><ThemeIcon size={20}/></button>
      <span className="tm-divider"/>
      <button className="tm-user-button" onClick={() => navigate("/team-member/profile")} aria-label="Open profile">
        <span className="tm-avatar"><UserRound size={21}/></span><span>Team Member</span><ChevronDown size={16}/>
      </button>
    </div>
  </header>;
}

let sidebarCollapsed = true;

export function useTeamMemberSidebar() {
  const [collapsed, setCollapsed] = useState(sidebarCollapsed);
  function toggleSidebar() {
    sidebarCollapsed = !sidebarCollapsed;
    setCollapsed(sidebarCollapsed);
  }
  return [collapsed, toggleSidebar];
}

export function TeamMemberSidebar({ active, collapsed, onToggle }) {
  const navigate = useNavigate();
  return <aside className="tm-sidebar" aria-label="Dashboard sidebar">
    <div className="tm-brand">
      {!collapsed && <div className="tm-brand-name"><NexusTree/><span><b>nexus.</b> <small>ERP</small></span></div>}
      <button className="tm-icon-button tm-collapse" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}><Menu size={23}/></button>
    </div>
    <nav className="tm-nav" aria-label="Dashboard navigation">{navigation.map(({ label, icon: Icon }) => {
      const path = label === "Home" ? "/team-member/dashboard" : label === "Task" ? "/team-member/task" : label === "Checklist" ? "/team-member/checklist" : label === "Profile" ? "/team-member/profile" : null;
      return <button key={label} disabled={!path} className={label === active ? "tm-active" : ""}
        onClick={path ? () => navigate(path) : undefined} title={collapsed || !path ? label : undefined}
        aria-label={label} aria-current={label === active ? "page" : undefined}>
        <Icon size={24}/>{!collapsed && <span>{label}</span>}
      </button>;
    })}</nav>
  </aside>;
}

export default function TeamMemberDashboard() {
  const [collapsed, toggleSidebar] = useTeamMemberSidebar();
  const [theme, cycleTheme] = useTeamMemberTheme();

  const stats = [
    ["Total Tasks", ClipboardList],
    ["Pending Tasks", Clock3],
    ["Completed Tasks", CircleCheck],
    ["Overdue Tasks", CircleAlert],
  ];

  return (
    <div className={"tm-dashboard tm-home-page" + (collapsed ? " tm-collapsed" : "")} data-theme={theme}>
      <TeamMemberSidebar active="Home" collapsed={collapsed} onToggle={toggleSidebar}/>

      <main className="tm-main">
        <TeamMemberHeader theme={theme} onToggleTheme={cycleTheme}/>

        <TeamBanner theme={theme}/>
        <section className="tm-stats" aria-label="Task summary">
          {stats.map(([label, Icon], index) => (
            <div className={"tm-stat tm-stat-" + index} key={label}>
              <span className="tm-stat-icon"><Icon size={36}/></span>
              <div><strong>—</strong><span>{label}</span></div>
            </div>
          ))}
        </section>

        <div className="tm-panels">
          <section className="tm-card">
            <div className="tm-card-heading">
              <h2><ClipboardList size={22}/> My Tasks</h2>
              <button className="tm-link" disabled>View All <ArrowRight size={18}/></button>
            </div>
            <div className="tm-empty"><ClipboardList size={30}/><p>No tasks assigned yet.</p></div>
          </section>
          <section className="tm-card tm-project-card">
            <div className="tm-card-heading"><h2><FolderOpen size={22}/> Project Details</h2></div>
            <div className="tm-empty"><FolderOpen size={30}/><p>Project details will appear here.</p></div>
          </section>
        </div>
      </main>
    </div>
  );
}

export function TeamMemberTasks() {
  const [collapsed, toggleSidebar] = useTeamMemberSidebar();
  const [theme, cycleTheme] = useTeamMemberTheme();
  const navigate = useNavigate();
  return (
    <div className={"tm-dashboard tm-task-shell" + (collapsed ? " tm-collapsed" : "")} data-theme={theme}>
      <TeamMemberSidebar active="Task" collapsed={collapsed} onToggle={toggleSidebar}/>
      <main className="tm-main">
        <TeamMemberHeader theme={theme} onToggleTheme={cycleTheme}/>
        <Tasks theme={theme} onOpenChecklist={() => navigate("/team-member/checklist")}
          hero={<TeamBanner projectName="Task Center" tagline="Your Assigned Work • Deadlines • Submissions" artwork="task" theme={theme}/>}/>
      </main>
    </div>
  );
}
