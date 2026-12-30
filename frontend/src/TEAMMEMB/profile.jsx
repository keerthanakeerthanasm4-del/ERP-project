import { useEffect, useRef, useState } from "react";
import { Building2, Camera, IdCard, Mail, Pencil, Save, UserRound, UsersRound, X } from "lucide-react";
import { API_URL } from "../api.js";
import "./profile.css";

const emptyProfile = { name: "", employeeId: "", email: "", department: "", designation: "Team Member", avatar: "" };

function readSavedProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem("teamMemberProfile") || "{}");
    const edits = saved.profileSource === "user-edit" ? {
      name: saved.name || "",
      employeeId: saved.employeeId || "",
      email: saved.email || "",
      department: saved.department || "",
    } : {};
    const photo = saved.avatarSource === "profile-upload" ? { avatar: saved.avatar || "" } : {};
    return { ...edits, ...photo };
  } catch {
    return {};
  }
}

function authToken() {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
}

const profileArtColor = color => color;

function profileFace(mesh, points, color) {
  mesh.push({ points, color });
}

function profileBox(mesh, x, y, z, w, h, d, colors) {
  if (w > 15 && d > 10) {
    const radius = Math.min(4, w / 8, d / 8);
    const bevel = Math.min(1.3, h / 3);
    function ring(level, inset) {
      const points = [];
      const halfW = w / 2 - inset, halfD = d / 2 - inset;
      const cornerRadius = Math.max(.5, radius - inset);
      const corners = [[halfW-cornerRadius,halfD-cornerRadius,0],[-halfW+cornerRadius,halfD-cornerRadius,Math.PI/2],[-halfW+cornerRadius,-halfD+cornerRadius,Math.PI],[halfW-cornerRadius,-halfD+cornerRadius,Math.PI*1.5]];
      for (const [cx,cz,angle] of corners) {
        for (let i = 0; i <= 4; i++) {
          const theta = angle + i * Math.PI / 8;
          points.push([x+cx+Math.cos(theta)*cornerRadius, level, z+cz+Math.sin(theta)*cornerRadius]);
        }
      }
      return points;
    }
    const rings = [ring(y-h/2,bevel), ring(y-h/2+bevel,0), ring(y+h/2-bevel,0), ring(y+h/2,bevel)];
    profileFace(mesh, rings[0], colors[2]);
    for (let layer = 0; layer < rings.length - 1; layer++) {
      for (let i = 0; i < rings[layer].length; i++) {
        const next = (i + 1) % rings[layer].length;
        profileFace(mesh, [rings[layer][i],rings[layer][next],rings[layer+1][next],rings[layer+1][i]], layer === 2 ? colors[0] : colors[2]);
      }
    }
    profileFace(mesh, rings[3], colors[0]);
    return;
  }
  const a = x-w/2, b = x+w/2, c = y-h/2, e = y+h/2, f = z-d/2, g = z+d/2;
  const points = [[a,c,f],[b,c,f],[b,e,f],[a,e,f],[a,c,g],[b,c,g],[b,e,g],[a,e,g]];
  const sides = [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]];
  sides.forEach((indices,index) => profileFace(mesh, indices.map(i => points[i]), colors[index === 3 ? 0 : index === 1 ? 1 : 2]));
}

function profileTube(mesh, y, radius, height, color, segments = 20, endRadius = radius) {
  const lower = [], upper = [];
  for (let i = 0; i < segments; i++) {
    const angle = i * Math.PI * 2 / segments;
    lower.push([Math.cos(angle) * radius, y - height / 2, Math.sin(angle) * radius]);
    upper.push([Math.cos(angle) * endRadius, y + height / 2, Math.sin(angle) * endRadius]);
  }
  profileFace(mesh, lower, color);
  profileFace(mesh, upper, color);
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    profileFace(mesh, [lower[i], lower[next], upper[next], upper[i]], color);
  }
}

// Same graduation-cap mesh as Home.jsx, including separate tassel faces for swinging motion.
function profileMakeCap() {
  const mesh = [];
  profileTube(mesh, 0, 20, 15, profileArtColor("#455f91"), 32, 22);
  profileTube(mesh, -7, 20, 2, profileArtColor("#8299d4"), 32);
  const top = [[-38,9,0],[0,9,-31],[38,9,0],[0,9,31]];
  const bottom = top.map(([x,y,z]) => [x,y-3,z]);
  const peak = [0,10.5,0];
  top.forEach((point,index) => profileFace(mesh, [point, top[(index+1)%4], peak], profileArtColor("#849ce4")));
  profileFace(mesh, bottom, profileArtColor("#465b94"));
  top.forEach((point,index) => profileFace(mesh, [point, top[(index+1)%4], bottom[(index+1)%4], bottom[index]], profileArtColor("#596eb0")));
  profileTube(mesh, 11, 3, 2, profileArtColor("#536897"), 12);

  // The tassel swings around its attachment point, as in the Home animation.
  const tasselStart = mesh.length;
  profileFace(mesh, [[0,12,0],[27,12,9],[28,11,9],[0,11,0]], profileArtColor("#f3a3b0"));
  profileFace(mesh, [[27,12,9],[29,12,9],[31,-7,10],[29,-7,10]], profileArtColor("#f4859d"));
  const fringe = [];
  profileTube(fringe, -9, 2, 7, profileArtColor("#f294a7"), 12, 3);
  fringe.forEach(part => profileFace(mesh, part.points.map(([x,y,z]) => [x+30,y,z+10]), part.color));
  mesh.slice(tasselStart).forEach(part => { part.tassel = true; });
  return mesh;
}

// Same curved page geometry, printed lines, and page-turn mesh as Home.jsx.
function profileMakeBook(cover) {
  const mesh = [];
  profileBox(mesh, 0, -2, 0, 66, 2.5, 43, [cover, cover, profileArtColor("#536d9a")]);
  for (const side of [-1, 1]) {
    const height = t => 2 + 5 * Math.sin(Math.PI * t) + 2 * t;
    for (let i = 0; i < 8; i++) {
      const t = i / 8, nextT = (i + 1) / 8;
      const x = side * t * 31, nextX = side * nextT * 31;
      profileFace(mesh, [[x,height(t),-20],[nextX,height(nextT),-20],[nextX,height(nextT),20],[x,height(t),20]], profileArtColor("#dce4f7"));
      profileFace(mesh, [[x,-.5,20],[nextX,-.5,20],[nextX,height(nextT),20],[x,height(t),20]], profileArtColor("#a4b6da"));
      profileFace(mesh, [[x,-.5,-20],[nextX,-.5,-20],[nextX,height(nextT),-20],[x,height(t),-20]], profileArtColor("#a4b6da"));
      if (i > 1 && i < 7) {
        for (let row = 0; row < 5; row++) {
          const z = -13 + row * 6;
          profileFace(mesh, [[x,height(t)+.12,z],[nextX,height(nextT)+.12,z],[nextX,height(nextT)+.12,z+.6],[x,height(t)+.12,z+.6]], profileArtColor("#9dafd2"));
        }
      }
    }
  }
  return mesh;
}

function profileMakeTurningPage() {
  const mesh = [];
  for (let i = 0; i < 8; i++) {
    const x = i * 29 / 8, nextX = (i + 1) * 29 / 8;
    profileFace(mesh, [[x,0,-19],[nextX,0,-19],[nextX,0,19],[x,0,19]], profileArtColor("#e5e4f4"));
  }
  for (let i = 0; i < 6; i++) {
    const z = -13 + i * 5;
    for (let j = 1; j < 7; j++) {
      const x = j * 29 / 8, nextX = (j + 1) * 29 / 8;
      profileFace(mesh, [[x,.18,z],[nextX,.18,z],[nextX,.18,z+.55],[x,.18,z+.55]], profileArtColor("#a5b6d5"));
    }
  }
  return mesh;
}

function profileTurnPage(mesh, angle) {
  return mesh.map(({ points, color }) => ({
    color,
    points: points.map(([x,y,z]) => {
      const t = x / 29;
      const bend = angle + Math.sin(Math.PI * t) * Math.sin(angle) * .22;
      const cosine = Math.cos(bend), sine = Math.sin(bend);
      return [x * cosine - y * sine, 3 + x * sine + y * cosine, z];
    }),
  }));
}

function profileRotatePoint([x,y,z], ax, ay, az) {
  let cosine = Math.cos(ax), sine = Math.sin(ax);
  [y,z] = [y*cosine-z*sine, y*sine+z*cosine];
  cosine = Math.cos(ay); sine = Math.sin(ay);
  [x,z] = [x*cosine+z*sine, -x*sine+z*cosine];
  cosine = Math.cos(az); sine = Math.sin(az);
  return [x*cosine-y*sine, x*sine+y*cosine, z];
}

function profileCreateMeshRenderer(sceneWidth, sceneHeight) {
  const resolution = 1.5;
  const width = Math.round(sceneWidth * resolution), height = Math.round(sceneHeight * resolution);
  const surface = document.createElement("canvas");
  surface.width = width; surface.height = height;
  const context = surface.getContext("2d");
  const image = context.createImageData(width, height);
  const pixels = image.data;
  const depth = new Float32Array(width * height);

  function triangle(a,b,c,r,g,blue,centerX,centerY) {
    const area = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
    if (Math.abs(area) < .001) return;
    const minX = Math.max(0, Math.floor(Math.min(a[0],b[0],c[0])));
    const maxX = Math.min(width-1, Math.ceil(Math.max(a[0],b[0],c[0])));
    const minY = Math.max(0, Math.floor(Math.min(a[1],b[1],c[1])));
    const maxY = Math.min(height-1, Math.ceil(Math.max(a[1],b[1],c[1])));
    const inverseArea = 1 / area;
    const stepU = (c[1]-a[1]) * inverseArea;
    const stepV = -(b[1]-a[1]) * inverseArea;
    for (let y = minY; y <= maxY; y++) {
      let u = ((minX+.5-a[0])*(c[1]-a[1])-(y+.5-a[1])*(c[0]-a[0])) * inverseArea;
      let v = ((b[0]-a[0])*(y+.5-a[1])-(b[1]-a[1])*(minX+.5-a[0])) * inverseArea;
      let index = y * width + minX;
      for (let x = minX; x <= maxX; x++, index++, u += stepU, v += stepV) {
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = a[2] + u * (b[2]-a[2]) + v * (c[2]-a[2]);
        if (z <= depth[index]) continue;
        depth[index] = z;
        const offset = index * 4;
        const dx = (x-centerX) / 220, dy = (y-centerY) / 180;
        const sheen = Math.max(0, 1-Math.abs(dx+dy*.65+.35)*3) * 7;
        const brightness = Math.max(.8, Math.min(1.15, 1.01-dx*.065-dy*.08));
        pixels[offset] = r * brightness + sheen;
        pixels[offset+1] = g * brightness + sheen;
        pixels[offset+2] = blue * brightness + sheen * 1.3;
        pixels[offset+3] = 255;
      }
    }
  }

  return {
    resolution,
    triangle,
    clear() { pixels.fill(0); depth.fill(0); },
    paint(ctx) { context.putImageData(image, 0, 0); ctx.drawImage(surface, 0, 0, sceneWidth, sceneHeight); },
  };
}

function profileDrawMesh(renderer, mesh, cx, cy, angles, scale = 1, swing = 0, paintColor = color => color) {
  for (const { points, color, tassel } of mesh) {
    const rotated = points.map(point => {
      let [x,y,z] = point;
      if (tassel && swing) {
        const dx = x - 27, dy = y - 12, cosine = Math.cos(swing), sine = Math.sin(swing);
        x = 27 + dx * cosine - dy * sine;
        y = 12 + dx * sine + dy * cosine;
      }
      return profileRotatePoint([x*scale,y*scale,z*scale], ...angles);
    });
    const a = rotated[1].map((value,index) => value - rotated[0][index]);
    const b = rotated[2].map((value,index) => value - rotated[0][index]);
    const normal = [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
    const length = Math.hypot(...normal) || 1;
    const sign = normal[2] < 0 ? -1 : 1;
    const light = Math.max(0, sign * (-.35*normal[0]+.55*normal[1]+.76*normal[2]) / length);
    const value = parseInt(paintColor(color).slice(1), 16);
    const spec = Math.pow(Math.max(0, sign * (-.2*normal[0]+.3*normal[1]+.93*normal[2]) / length), 20) * 32;
    const rim = Math.pow(1-Math.abs(normal[2]) / length, 2) * 12;
    const shade = .53 + .53 * light;
    const rgb = [value >> 16, (value >> 8) & 255, value & 255].map((channel,index) =>
      Math.min(255, Math.round(channel*shade + spec + rim*[.8,.9,1.5][index]))
    );
    const projected = rotated.map(([x,y,z]) => {
      const perspective = 750 / (750 - z);
      return [(cx+x*perspective)*renderer.resolution, (cy-y*perspective)*renderer.resolution, 1/(750-z)];
    });
    for (let i = 1; i < projected.length - 1; i++) {
      renderer.triangle(projected[0], projected[i], projected[i+1], ...rgb, cx*renderer.resolution, cy*renderer.resolution);
    }
  }
}

function ProfileIllustrationCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !context) return undefined;

    const sceneWidth = 700, sceneHeight = 390;
    const renderer = profileCreateMeshRenderer(sceneWidth, sceneHeight);
    const cap = profileMakeCap();
    const book = profileMakeBook(profileArtColor("#819de4"));
    const page = profileMakeTurningPage();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let paintColor = color => color;
    let frameId = 0, start = 0, last = -100;

    function syncTheme() {
      const dashboard = canvas.closest(".tm-dashboard");
      const light = dashboard?.dataset.theme === "silver" || document.documentElement.dataset.nexusMode === "light" || document.documentElement.dataset.theme === "marigold";
      if (!light) { paintColor = color => color; return; }
      const styles = getComputedStyle(canvas);
      const palette = Object.fromEntries(["base","nav","raised","text","muted","accent","action","soft"].map(key => [key, styles.getPropertyValue("--n-" + key).trim()]));
      paintColor = color => {
        const hex = color.match(/^#([\da-f]{6})$/i);
        if (!hex) return color;
        const [red,green,blue] = hex[1].match(/../g).map(channel => parseInt(channel,16));
        const brightness = red*.2126 + green*.7152 + blue*.0722;
        const warm = red > green*1.08 && red > blue*.95;
        const role = warm ? (blue > green ? "soft" : brightness > 170 ? "accent" : "action")
          : brightness > 205 ? "raised" : brightness > 175 ? "base" : brightness > 155 ? "nav" : brightness > 105 ? "muted" : "text";
        return palette[role] || color;
      };
    }

    function draw(seconds) {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const pixelWidth = Math.round(bounds.width * ratio), pixelHeight = Math.round(bounds.height * ratio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth; canvas.height = pixelHeight;
      }
      context.setTransform(pixelWidth / sceneWidth, 0, 0, pixelHeight / sceneHeight, 0, 0);
      context.clearRect(0, 0, sceneWidth, sceneHeight);
      renderer.clear();

      const t = reducedMotion ? 0 : seconds;
      const capSwing = Math.sin(t * 1.4) * .14;
      profileDrawMesh(renderer, cap, 158, 52 + 2 * Math.cos(t * .6), [.48 + Math.sin(t*.7)*.07, -.3 + Math.sin(t*.45)*.22, -.12], 1.3, capSwing, paintColor);

      const cycle = t % 16;
      const smooth = n => { const value = Math.max(0, Math.min(1, n)); return value*value*(3-2*value); };
      const turn = smooth((cycle-2)/2) * (1-smooth((cycle-5)/2));
      const bookAngles = [.55 + Math.sin(t*.75)*.045, -.32, -.13 + Math.sin(t*.6)*.045];
      const bookX = 632 + Math.cos(t*.6)*.75;
      profileDrawMesh(renderer, book, bookX, 207.5, bookAngles, 1.28, 0, paintColor);
      profileDrawMesh(renderer, profileTurnPage(page, Math.PI*turn), bookX, 207.5, bookAngles, 1.28, 0, paintColor);
      renderer.paint(context);
    }

    function animate(now) {
      if (!start) start = now;
      if (now - last >= 32) { draw((now-start)/1000); last = now; }
      frameId = window.requestAnimationFrame(animate);
    }

    syncTheme();
    draw(0);
    const resizeObserver = new ResizeObserver(() => { if (reducedMotion) draw(0); });
    resizeObserver.observe(canvas);
    const themeObserver = new MutationObserver(syncTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-nexus-mode", "data-theme"] });
    const dashboard = canvas.closest(".tm-dashboard");
    if (dashboard) themeObserver.observe(dashboard, { attributes: true, attributeFilter: ["data-theme"] });
    if (!reducedMotion) frameId = window.requestAnimationFrame(animate);
    return () => { window.cancelAnimationFrame(frameId); resizeObserver.disconnect(); themeObserver.disconnect(); };
  }, []);

  return <canvas className="profile-illustration-canvas" ref={canvasRef} aria-hidden="true"/>;
}

function ProfileAmbientArtwork() {
  return (
    <svg className="profile-ambient-art" viewBox="0 0 1400 780" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="profile-ambient-line" x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="var(--tm-lavender)" stopOpacity="0"/>
          <stop offset=".42" stopColor="var(--tm-lavender)" stopOpacity=".42"/>
          <stop offset=".72" stopColor="var(--tm-pink)" stopOpacity=".32"/>
          <stop offset="1" stopColor="var(--tm-lavender)" stopOpacity="0"/>
        </linearGradient>
        <linearGradient id="profile-device-metal" x1="0" y1="0" x2=".9" y2="1">
          <stop stopColor="var(--tm-lavender)" stopOpacity=".82"/>
          <stop offset="1" stopColor="var(--tm-card)" stopOpacity=".96"/>
        </linearGradient>
        <linearGradient id="profile-device-screen" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--tm-bg)"/>
          <stop offset="1" stopColor="var(--tm-raised)"/>
        </linearGradient>
        <linearGradient id="profile-book-paper" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--tm-text)" stopOpacity=".96"/>
          <stop offset="1" stopColor="var(--tm-lavender)" stopOpacity=".6"/>
        </linearGradient>
      </defs>
      <path className="profile-ambient-wave profile-ambient-wave-one" d="M-80 500 C170 385 260 610 510 493 S875 347 1070 483 1290 574 1490 390"/>
      <path className="profile-ambient-wave profile-ambient-wave-two" d="M-90 560 C150 455 300 690 545 560 S875 450 1085 565 1320 650 1490 500"/>
      <path className="profile-ambient-orbit" d="M230 230 C355 110 530 120 620 245 S845 368 1010 250 1260 160 1360 275"/>

      <circle className="profile-ambient-node profile-ambient-node-one" r="4"><animateMotion dur="17s" repeatCount="indefinite" path="M-80 500 C170 385 260 610 510 493 S875 347 1070 483 1290 574 1490 390"/></circle>
      <circle className="profile-ambient-node profile-ambient-node-two" r="3"><animateMotion dur="21s" repeatCount="indefinite" path="M-90 560 C150 455 300 690 545 560 S875 450 1085 565 1320 650 1490 500"/></circle>
    </svg>
  );
}

function ProfileAmbientCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !context) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const particles = Array.from({ length: 34 }, (_, index) => ({
      x: ((index * 67 + 23) % 101) / 100,
      y: ((index * 37 + 11) % 93 + 3) / 100,
      radius: 1 + (index % 3) * .55,
      phase: index * 1.71,
      drift: .8 + (index % 4) * .3,
    }));
    let width = 0;
    let height = 0;
    let frameId = 0;
    let accent = "#B29BDD";
    let highlight = "#FF947D";

    function syncTheme() {
      const styles = getComputedStyle(document.documentElement);
      accent = styles.getPropertyValue("--n-action").trim() || accent;
      highlight = styles.getPropertyValue("--n-accent").trim() || highlight;
    }
    function resize() {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    function render(milliseconds = 0) {
      context.clearRect(0, 0, width, height);
      particles.forEach((particle, index) => {
        const time = reducedMotion ? 0 : milliseconds / 1000;
        const x = (particle.x * width + Math.sin(time * .28 * particle.drift + particle.phase) * 12 + time * particle.drift * 2) % width;
        const y = particle.y * height + Math.cos(time * .22 + particle.phase) * 8;
        const pulse = reducedMotion ? .42 : .24 + (Math.sin(time * 1.25 + particle.phase) + 1) * .25;
        context.globalAlpha = pulse;
        context.fillStyle = index % 5 === 0 ? highlight : accent;
        context.shadowColor = context.fillStyle;
        context.shadowBlur = 9;
        context.beginPath();
        context.arc(x, y, particle.radius, 0, Math.PI * 2);
        context.fill();
      });
      context.globalAlpha = 1;
      context.shadowBlur = 0;
      if (!reducedMotion) frameId = window.requestAnimationFrame(render);
    }

    syncTheme();
    resize();
    render();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const themeObserver = new MutationObserver(() => { syncTheme(); render(); });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-nexus-mode", "data-theme"] });
    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      themeObserver.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="profile-particle-canvas" aria-hidden="true"/>;
}

export default function Profile() {
  const [profile, setProfile] = useState(() => ({ ...emptyProfile, ...readSavedProfile() }));
  const [draft, setDraft] = useState(profile);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const photoInput = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    const token = authToken();
    if (!token) {
      setProfileError("Sign in to load your profile.");
      setLoading(false);
      return () => controller.abort();
    }

    async function loadProfile() {
      try {
        const response = await fetch(`${API_URL}/api/team-member/profile`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok || !data.success || !data.profile) {
          throw new Error(data.message || "Unable to load your profile.");
        }
        const saved = readSavedProfile();
        const next = {
          ...emptyProfile,
          name: data.profile.name || "",
          employeeId: data.profile.usn || "",
          email: data.profile.email || "",
          department: data.profile.department || "",
          avatar: data.profile.profileImage || saved.avatar || "",
          designation: "Team Member",
        };
        setProfile(next);
        setDraft(next);
        setProfileError("");
      } catch (error) {
        if (!controller.signal.aborted) setProfileError(error.message || "Unable to load your profile.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadProfile();
    return () => controller.abort();
  }, []);

  function changeField(event) {
    setDraft(current => ({ ...current, [event.target.name]: event.target.value, designation: "Team Member" }));
  }

  function handlePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setProfileError("Profile photo must be 3 MB or smaller.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const updated = { ...(isEditing ? draft : profile), avatar: String(reader.result || ""), avatarSource: "profile-upload" };
      if (isEditing) {
        setDraft(updated);
        return;
      }
      void saveProfile(updated);
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }
async function saveProfile(values = draft) {
  const token = authToken();

  if (!token) {
    setProfileError("Sign in to save your profile.");
    return;
  }

  try {
    const response = await fetch(`${API_URL}/api/team-member/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: values.name,
        email: values.email,
        usn: values.employeeId,
        department: values.department,
        profileImage: values.avatar || null,
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.success || !data.profile) {
      throw new Error(data.message || "Unable to save your profile.");
    }

    const updated = {
      ...values,
      avatar: data.profile.profileImage || "",
      name: data.profile.name || "",
      email: data.profile.email || "",
      employeeId: data.profile.usn || "",
      department: data.profile.department || "",
      designation: "Team Member",
      profileSource: "user-edit",
    };

    setProfile(updated);
    setDraft(updated);
    localStorage.setItem("teamMemberProfile", JSON.stringify(updated));
    setProfileError("");
    setIsEditing(false);
  } catch (error) {
    setProfileError(error.message || "Unable to save your profile.");
  }
}
  
  function cancelEdit() {
    setDraft(profile);
    setIsEditing(false);
  }

  const displayName = isEditing ? draft.name : profile.name;

  return (
    <section className="profile-page">
      <ProfileAmbientArtwork />
      <ProfileAmbientCanvas />
      <ProfileIllustrationCanvas />
      <div className="profile-card">
        <aside className="profile-card-person">
          <div className="profile-avatar-wrap">
            <div className="profile-avatar-slot">
              {(isEditing ? draft.avatar : profile.avatar) ? (
                <img className="profile-avatar-image" src={isEditing ? draft.avatar : profile.avatar} alt={`${displayName || ""} profile portrait`}/>
              ) : (
                <UserRound className="profile-avatar-placeholder" aria-hidden="true"/>
              )}
            </div>
            <button className="profile-photo-button" type="button" aria-label="Upload profile photo" title="Upload profile photo" onClick={() => photoInput.current?.click()}>
              <Camera size={16}/>
            </button>
            <input ref={photoInput} className="profile-photo-input" type="file" accept="image/*" aria-label="Choose profile photo" onChange={handlePhoto}/>
          </div>
          <h1>{displayName || (loading ? "Loading profile…" : "")}</h1>
          <span className="profile-role"><UsersRound size={15}/> Team Member</span>
        </aside>

        <div className="profile-card-divider" aria-hidden="true"/>

        <section className="profile-card-details" aria-labelledby="profile-details-heading">
          <div className="profile-card-heading">
            <h2 id="profile-details-heading">Profile Details</h2>
            <div className="profile-card-heading-actions">
              {loading && <span className="profile-loading-mark" aria-label="Loading profile"/>}
              {isEditing ? (
                <>
                  <button className="profile-edit-button" type="button" onClick={() => void saveProfile()}><Save size={15}/> Save</button>
                  <button className="profile-cancel-button" type="button" onClick={cancelEdit}><X size={15}/> Cancel</button>
                </>
              ) : (
                <button className="profile-edit-button" type="button" onClick={() => { setDraft(profile); setIsEditing(true); }}><Pencil size={15}/> Edit Profile</button>
              )}
            </div>
          </div>

          {!!profileError && <p className="profile-fetch-status" role="status">{profileError}</p>}
          <div className="profile-detail-list">
            {[
              { label: "Name", name: "name", icon: UserRound },
              { label: "USN", name: "employeeId", icon: IdCard },
              { label: "Department", name: "department", icon: Building2 },
              { label: "Email", name: "email", icon: Mail },
            ].map(({ label, name, icon: Icon }) => (
              <div className="profile-detail-row" key={name}>
                <Icon size={17} aria-hidden="true"/>
                <span className="profile-detail-label">{label}</span>
                {isEditing ? (
                  <input name={name} aria-label={label} value={draft[name] || ""} onChange={changeField}/>
                ) : (
                  <strong>{profile[name] || ""}</strong>
                )}
              </div>
            ))}
          </div>
        </section>
        <span className="profile-card-block profile-card-block-one" aria-hidden="true"/>
        <span className="profile-card-block profile-card-block-two" aria-hidden="true"/>
      </div>
    </section>
  );
}
