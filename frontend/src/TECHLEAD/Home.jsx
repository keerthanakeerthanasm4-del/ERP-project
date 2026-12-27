import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  FolderKanban,
  House,
  LogOut,
  Menu,
  Moon,
  Sun,
  UserCog,
  UserRound,
  Users,
} from "lucide-react";

import { API_URL } from "../api.js";
import TechLeadProfile from "./TechLeadProfile.jsx";
import TaskStudio from "./TaskStudio.jsx";
import ProjectWorkspace from "./ProjectWorkspace.jsx";
import "./Home.css";

const THEME_KEY = "nexus-tech-lead-theme";
const iconAnimations = new WeakMap();

function animateClickedIcon(event) {
  const control = event.target.closest?.("button, a");
  const icon = event.target.closest?.("svg") || control?.querySelector("svg");
  if (!icon?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  iconAnimations.get(icon)?.cancel();
  const animation = icon.animate([
    { transform: "translateY(0) scale(1)" },
    { transform: "translateY(-4px) scale(1.2) rotate(-10deg)", offset: .4 },
    { transform: "translateY(1px) scale(.96) rotate(4deg)", offset: .75 },
    { transform: "translateY(0) scale(1)" },
  ], { duration: 580, easing: "cubic-bezier(.2,.7,.2,1)" });
  iconAnimations.set(icon, animation);

  const bounds = icon.getBoundingClientRect();
  const ripple = document.createElement("span");
  Object.assign(ripple.style, {
    position: "fixed", pointerEvents: "none", zIndex: "9999",
    left: `${bounds.left + bounds.width / 2 - 18}px`,
    top: `${bounds.top + bounds.height / 2 - 18}px`,
    width: "36px", height: "36px", borderRadius: "50%",
    border: "2px solid #d2b7ff", boxShadow: "0 0 14px #b48aff88",
  });
  document.body.appendChild(ripple);
  const glow = ripple.animate([
    { transform: "scale(.65)", opacity: .9 },
    { transform: "scale(1.8)", opacity: 0 },
  ], { duration: 580, easing: "ease-out" });
  glow.finished.then(() => ripple.remove(), () => ripple.remove());
}

const NAV_ITEMS = [
  { label: "Home", icon: House, path: "/tech-lead" },
  { label: "My Projects", icon: FolderKanban, path: "/tech-lead/projects" },
  { label: "Assign Tasks", icon: ClipboardCheck, path: "/tech-lead/assign-tasks" },
  { label: "My Profile", icon: UserRound, path: "/tech-lead/profile" },
];

function SidebarArtwork() {
  return <div className="tl-sidebar-art" aria-hidden="true">
    <svg className="tl-art-clipboard" viewBox="0 0 230 210" fill="none">
      <defs>
        <linearGradient id="tl-clip-fill" x1="50" y1="35" x2="170" y2="170" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d9b3ff"/><stop offset=".48" stopColor="#9b62d4"/><stop offset="1" stopColor="#502777"/>
        </linearGradient>
        <radialGradient id="tl-clip-halo">
          <stop stopColor="#b473ff" stopOpacity=".36"/><stop offset="1" stopColor="#9a55f0" stopOpacity="0"/>
        </radialGradient>
        <filter id="tl-clip-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5"/>
        </filter>
      </defs>
      <ellipse cx="113" cy="125" rx="110" ry="80" fill="url(#tl-clip-halo)"/>
      <ellipse cx="111" cy="173" rx="87" ry="20" stroke="#a35fe2" strokeWidth="3" opacity=".55" filter="url(#tl-clip-glow)"/>
      <ellipse cx="111" cy="173" rx="87" ry="20" stroke="#c18bff" strokeWidth="1.3" opacity=".7"/>
      <g transform="rotate(-10 109 106)">
        <rect x="58" y="39" width="102" height="133" rx="13" stroke="#b479fa" strokeWidth="7" opacity=".6" filter="url(#tl-clip-glow)"/>
        <rect x="58" y="39" width="102" height="133" rx="13" fill="#342044" stroke="url(#tl-clip-fill)" strokeWidth="4"/>
        <rect x="65" y="46" width="88" height="119" rx="8" fill="#402653" stroke="#8b57b5" strokeWidth="1.2"/>
        <path d="M89 39H129V51H89Z" fill="url(#tl-clip-fill)" stroke="#dbb5ff" strokeWidth="1.4"/>
        <path d="M100 39V33A9 9 0 0 1 118 33V39" fill="#a76cdb" stroke="#d9b3ff" strokeWidth="2"/>
        <circle cx="109" cy="33" r="3" fill="#432456"/>
        {[76, 103, 130].map((y) => <g key={y} stroke="#c99af5" strokeLinecap="round" strokeLinejoin="round">
          <path d={`M76 ${y}L80 ${y + 4}L87 ${y - 4}`} strokeWidth="2.8"/>
          <path d={`M97 ${y}H140`} strokeWidth="3" opacity=".8"/>
        </g>)}
      </g>
      <circle cx="155" cy="155" r="22" fill="#492963" stroke="#d5aaff" strokeWidth="3"/>
      <path d="M145 155L152 162L166 147" stroke="#e6cbff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
      <g fill="#d7b1ff"><path d="M185 72L187 78L193 80L187 82L185 88L183 82L177 80L183 78Z"/><circle cx="42" cy="117" r="2"/></g>
    </svg>
    <svg className="tl-art-waves" viewBox="0 0 240 76" preserveAspectRatio="none" fill="none">
      {Array.from({ length: 12 }, (_, i) => <path key={i}
        d={`M-20 ${18 + i * 4} C45 ${-25 + i * 4}, 104 ${92 + i * 2}, 160 ${45 + i * 3} S230 ${12 + i * 3}, 260 ${25 + i * 3}`}
        stroke="#ae73ed" strokeWidth="1.2" opacity={.55 - i * .025} />)}
    </svg>
  </div>;
}

function readUser() {
  try {
    return JSON.parse(
      localStorage.getItem("user") ||
      sessionStorage.getItem("user") ||
      "null"
    );
  } catch {
    return null;
  }
}

function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "silver"
      ? "silver"
      : "midnight";
  } catch {
    return "midnight";
  }
}

function token() {
  return (
    localStorage.getItem("token") ||
    sessionStorage.getItem("token")
  );
}

function dateLabel(value) {
  if (!value) return "Not set";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not set"
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

   
function NexusMark() {
  return (
    <svg
      className="tl-nexus-mark"
      viewBox="0 0 240 250"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Nexus ERP circuit tree logo"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Main central trunk and upper branches */}
        <path d="M120 235 V25" />
        <path d="M120 91 L78 49" />
        <path d="M120 91 L162 49" />

        {/* Curved upper side branches */}
        <path d="M120 150 L76 117 C57 103 49 88 49 77" />
        <path d="M120 150 L164 117 C183 103 191 88 191 77" />

        {/* Inner vertical branches */}
        <path d="M86 94 V130" />
        <path d="M154 94 V130" />

        {/* Horizontal branches */}
        <path d="M86 130 L25 130" />
        <path d="M154 130 L215 130" />

        {/* Lower curved branches */}
        <path d="M120 150 C96 143 79 150 65 165 L48 183" />
        <path d="M120 150 C144 143 161 150 175 165 L192 183" />

        {/* Root structure */}
        <path d="M120 150 V177 C120 193 111 204 96 212 C81 220 75 230 75 240" />
        <path d="M120 177 C120 193 129 204 144 212 C159 220 165 230 165 240" />
        <path d="M120 177 V247" />
        <path d="M96 212 C85 222 75 224 61 224 H43" />
        <path d="M144 212 C155 222 165 224 179 224 H197" />
      </g>

      {/* Hollow circular terminal nodes */}
      <g
        fill="var(--tl-logo-hole, #DDE3E8)"
        stroke="currentColor"
        strokeWidth="7"
      >
        <circle cx="120" cy="25" r="13" />
        <circle cx="78" cy="49" r="13" />
        <circle cx="162" cy="49" r="13" />
        <circle cx="49" cy="77" r="13" />
        <circle cx="191" cy="77" r="13" />
        <circle cx="86" cy="94" r="13" />
        <circle cx="154" cy="94" r="13" />
        <circle cx="25" cy="130" r="13" />
        <circle cx="215" cy="130" r="13" />
        <circle cx="48" cy="183" r="13" />
        <circle cx="192" cy="183" r="13" />
      </g>
    </svg>
  );
}


function face(mesh, points, color) {
  mesh.push({ points, color });
}

function box(mesh, x, y, z, w, h, d, colors) {
  if (w > 15 && d > 10) {
    const radius = Math.min(4, w / 8, d / 8);
    const bevel = Math.min(1.3, h / 3);

    function ring(level, inset) {
      const points = [];
      const hw = w / 2 - inset;
      const hd = d / 2 - inset;
      const r = Math.max(0.5, radius - inset);

      const corners = [
        [hw - r, hd - r, 0],
        [-hw + r, hd - r, Math.PI / 2],
        [-hw + r, -hd + r, Math.PI],
        [hw - r, -hd + r, Math.PI * 1.5],
      ];

      for (const [cx, cz, angle] of corners) {
        for (let i = 0; i <= 4; i++) {
          const a = angle + i * Math.PI / 8;
          points.push([
            x + cx + Math.cos(a) * r,
            level,
            z + cz + Math.sin(a) * r,
          ]);
        }
      }

      return points;
    }

    const rings = [
      ring(y - h / 2, bevel),
      ring(y - h / 2 + bevel, 0),
      ring(y + h / 2 - bevel, 0),
      ring(y + h / 2, bevel),
    ];

    face(mesh, rings[0], colors[2]);

    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < rings[j].length; i++) {
        const n = (i + 1) % rings[j].length;

        face(
          mesh,
          [
            rings[j][i],
            rings[j][n],
            rings[j + 1][n],
            rings[j + 1][i],
          ],
          j === 2 ? colors[0] : colors[2]
        );
      }
    }

    face(mesh, rings[3], colors[0]);
    return;
  }

  const a = x - w / 2;
  const b = x + w / 2;
  const c = y - h / 2;
  const e = y + h / 2;
  const f = z - d / 2;
  const g = z + d / 2;

  const p = [
    [a, c, f], [b, c, f], [b, e, f], [a, e, f],
    [a, c, g], [b, c, g], [b, e, g], [a, e, g],
  ];

  const sides = [
    [0, 1, 2, 3],
    [4, 7, 6, 5],
    [0, 4, 5, 1],
    [3, 2, 6, 7],
    [0, 3, 7, 4],
    [1, 5, 6, 2],
  ];

  sides.forEach((indices, i) =>
    face(
      mesh,
      indices.map((n) => p[n]),
      colors[i === 3 ? 0 : i === 1 ? 1 : 2]
    )
  );
}

function tube(
  mesh,
  y,
  radius,
  height,
  color,
  segments = 20,
  endRadius = radius
) {
  const lower = [];
  const upper = [];

  for (let i = 0; i < segments; i++) {
    const a = (i * Math.PI * 2) / segments;

    lower.push([
      Math.cos(a) * radius,
      y - height / 2,
      Math.sin(a) * radius,
    ]);

    upper.push([
      Math.cos(a) * endRadius,
      y + height / 2,
      Math.sin(a) * endRadius,
    ]);
  }

  face(mesh, lower, color);
  face(mesh, upper, color);

  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;

    face(
      mesh,
      [lower[i], lower[j], upper[j], upper[i]],
      color
    );
  }
}

function makeLaptop() {
  const m = [];

  box(m, 0, 0, 0, 100, 5, 65, [
    "#a9bdf3", "#8798cf", "#52638d",
  ]);

  box(m, 0, -3, 0, 94, 1.5, 61, [
    "#62749e", "#435478", "#354565",
  ]);

  box(m, 0, 2.8, -7, 83, 1, 33, [
    "#293a5b", "#334767", "#334767",
  ]);

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 13; c++) {
      box(
        m,
        -37 + c * 6.15,
        3.6,
        -20 + r * 6.1,
        4.9,
        0.8,
        4.5,
        ["#556889", "#344462", "#263653"]
      );
    }
  }

  box(m, 0, 3, 20, 29, 0.5, 13, [
    "#849ac7", "#758ab7", "#61759e",
  ]);

  const screenPoint = (x, y, z = 0) => [
    x,
    3 + y,
    -29 - y * 0.23 + z,
  ];

  const screenFace = (coords, color, z = 0) =>
    face(
      m,
      coords.map(([x, y]) => screenPoint(x, y, z)),
      color
    );

  const rectangle = (x, y, w, h, color, z) =>
    screenFace(
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      color,
      z
    );

  function roundedScreen(x, y, w, h, r) {
    const points = [];

    const corners = [
      [x + w - r, y + h - r, 0],
      [x + r, y + h - r, Math.PI / 2],
      [x + r, y + r, Math.PI],
      [x + w - r, y + r, Math.PI * 1.5],
    ];

    for (const [cx, cy, a] of corners) {
      for (let i = 0; i <= 4; i++) {
        const t = a + i * Math.PI / 8;

        points.push([
          cx + r * Math.cos(t),
          cy + r * Math.sin(t),
        ]);
      }
    }

    return points;
  }

  const lid = roundedScreen(-49, 0, 98, 59, 4);

  screenFace(lid, "#9aaee1");

  lid.forEach(([x, y], i) => {
    const [xx, yy] = lid[(i + 1) % lid.length];

    face(
      m,
      [
        screenPoint(x, y),
        screenPoint(xx, yy),
        screenPoint(xx, yy, -2),
        screenPoint(x, y, -2),
      ],
      "#53668e"
    );
  });

  screenFace(
    roundedScreen(-47, 2, 94, 55, 3),
    "#263655",
    0.4
  );

  screenFace(
    roundedScreen(-44, 5, 88, 49, 2),
    "#172943",
    0.8
  );

  rectangle(-40, 48, 77, 1, "#6786ac", 1);
  rectangle(-39, 41, 25, 2, "#8fbbdf", 1);

  for (let i = 0; i < 5; i++) {
    rectangle(
      -39,
      34 - i * 5,
      13 + (i % 3) * 6,
      1.6,
      i === 2 ? "#f39aab" : "#779dc9",
      1
    );
  }

  rectangle(1, 8, 1, 36, "#415979", 1);

  screenFace(
    [[13, 25], [20, 31], [22, 29], [17, 25], [22, 21], [20, 19]],
    "#92c5eb",
    1
  );

  screenFace(
    [[34, 25], [27, 31], [25, 29], [30, 25], [25, 21], [27, 19]],
    "#92c5eb",
    1
  );

  screenFace(
    [[24, 34], [26, 34], [22, 16], [20, 16]],
    "#f0a0b4",
    1
  );

  rectangle(9, 39, 25, 1.5, "#779dc9", 1);
  rectangle(9, 12, 24, 1.5, "#779dc9", 1);

  return m;
}
function makeCap() {
  const m = [];

  tube(m, 0, 20, 15, "#455f91", 32, 22);
  tube(m, -7, 20, 2, "#8299d4", 32);

  const top = [
    [-38, 9, 0],
    [0, 9, -31],
    [38, 9, 0],
    [0, 9, 31],
  ];

  const bottom = top.map(([x, y, z]) => [x, y - 3, z]);
  const peak = [0, 10.5, 0];

  top.forEach((p, i) =>
    face(m, [p, top[(i + 1) % 4], peak], "#849ce4")
  );

  face(m, bottom, "#465b94");

  top.forEach((p, i) =>
    face(
      m,
      [
        p,
        top[(i + 1) % 4],
        bottom[(i + 1) % 4],
        bottom[i],
      ],
      "#596eb0"
    )
  );

  tube(m, 11, 3, 2, "#536897", 12);

  const tasselStart = m.length;

  face(
    m,
    [[0, 12, 0], [27, 12, 9], [28, 11, 9], [0, 11, 0]],
    "#f3a3b0"
  );

  face(
    m,
    [[27, 12, 9], [29, 12, 9], [31, -7, 10], [29, -7, 10]],
    "#f4859d"
  );

  const fringe = [];

  tube(fringe, -9, 2, 7, "#f294a7", 12, 3);

  fringe.forEach((p) =>
    face(
      m,
      p.points.map(([x, y, z]) => [x + 30, y, z + 10]),
      p.color
    )
  );

  m.slice(tasselStart).forEach((p) => {
    p.tassel = true;
  });

  return m;
}

function makeBook(cover) {
  const m = [];

  box(m, 0, -2, 0, 66, 2.5, 43, [
    cover,
    cover,
    "#536d9a",
  ]);

  for (const side of [-1, 1]) {
    const height = (t) => 2 + 5 * Math.sin(Math.PI * t) + 2 * t;

    for (let i = 0; i < 8; i++) {
      const t = i / 8;
      const u = (i + 1) / 8;

      const x = side * t * 31;
      const xx = side * u * 31;

      face(
        m,
        [
          [x, height(t), -20],
          [xx, height(u), -20],
          [xx, height(u), 20],
          [x, height(t), 20],
        ],
        "#dce4f7"
      );

      face(
        m,
        [
          [x, -0.5, 20],
          [xx, -0.5, 20],
          [xx, height(u), 20],
          [x, height(t), 20],
        ],
        "#a4b6da"
      );

      face(
        m,
        [
          [x, -0.5, -20],
          [xx, -0.5, -20],
          [xx, height(u), -20],
          [x, height(t), -20],
        ],
        "#a4b6da"
      );

      if (i > 1 && i < 7) {
        for (let row = 0; row < 5; row++) {
          const z = -13 + row * 6;

          face(
            m,
            [
              [x, height(t) + 0.12, z],
              [xx, height(u) + 0.12, z],
              [xx, height(u) + 0.12, z + 0.6],
              [x, height(t) + 0.12, z + 0.6],
            ],
            "#9dafd2"
          );
        }
      }
    }
  }

  return m;
}

function makeTurningPage() {
  const m = [];

  for (let i = 0; i < 8; i++) {
    const x = (i * 29) / 8;
    const xx = ((i + 1) * 29) / 8;

    face(
      m,
      [
        [x, 0, -19],
        [xx, 0, -19],
        [xx, 0, 19],
        [x, 0, 19],
      ],
      "#e5e4f4"
    );
  }

  for (let i = 0; i < 6; i++) {
    const z = -13 + i * 5;

    for (let j = 1; j < 7; j++) {
      const x = (j * 29) / 8;
      const xx = ((j + 1) * 29) / 8;

      face(
        m,
        [
          [x, 0.18, z],
          [xx, 0.18, z],
          [xx, 0.18, z + 0.55],
          [x, 0.18, z + 0.55],
        ],
        "#a5b6d5"
      );
    }
  }

  return m;
}

function turnPage(mesh, angle) {
  return mesh.map(({ points, color }) => ({
    color,

    points: points.map(([x, y, z]) => {
      const t = x / 29;

      const bend =
        angle + Math.sin(Math.PI * t) * Math.sin(angle) * 0.22;

      const c = Math.cos(bend);
      const s = Math.sin(bend);

      return [
        x * c - y * s,
        3 + x * s + y * c,
        z,
      ];
    }),
  }));
}

function makeScreenGlint(position) {
  const m = [];
  const x = -40 + position * 65;

  const point = (u, v) => [
    u,
    3 + v,
    -29 - v * 0.23 + 0.92,
  ];

  face(
    m,
    [
      point(x, 7),
      point(x + 3, 7),
      point(Math.min(42, x + 15), 51),
      point(Math.min(39, x + 12), 51),
    ],
    "#263b55"
  );

  return m;
}

function makePencil() {
  const m = [];

  tube(m, 0, 2.8, 34, "#92a9e4", 6);
  tube(m, 17.5, 3, 3, "#b6c5e7", 12);
  tube(m, 20.5, 2.8, 3, "#ef96ad", 12);
  tube(m, -20, 0.6, 6, "#e0c5b5", 6, 2.8);
  tube(m, -23.4, 0.1, 2, "#334363", 6, 0.7);

  return m;
}

function makeChip() {
  const m = [];

  box(m, 0, 0, 0, 39, 4, 39, [
    "#427c91",
    "#355e76",
    "#29465e",
  ]);

  for (let i = 0; i < 7; i++) {
    const p = -12 + i * 4;

    box(m, p, 1, -21, 1.8, 1.5, 6, [
      "#e4b2a9", "#b97e88", "#986d80",
    ]);

    box(m, p, 1, 21, 1.8, 1.5, 6, [
      "#e4b2a9", "#b97e88", "#986d80",
    ]);

    box(m, -21, 1, p, 6, 1.5, 1.8, [
      "#e4b2a9", "#b97e88", "#986d80",
    ]);

    box(m, 21, 1, p, 6, 1.5, 1.8, [
      "#e4b2a9", "#b97e88", "#986d80",
    ]);
  }

  box(m, 0, 3.5, 0, 25, 3, 25, [
    "#718ec3", "#405887", "#354a72",
  ]);

  box(m, 0, 5.5, 0, 19, 1.5, 19, [
    "#263d61", "#344b70", "#293e60",
  ]);

  for (let i = 0; i < 3; i++) {
    const z = -5 + i * 5;

    face(
      m,
      [
        [-7, 6.4, z],
        [-2, 6.4, z],
        [-2, 6.4, z + 0.7],
        [-7, 6.4, z + 0.7],
      ],
      "#92d8dd"
    );

    face(
      m,
      [
        [2, 6.4, z],
        [7, 6.4, z],
        [7, 6.4, z + 0.7],
        [2, 6.4, z + 0.7],
      ],
      "#92d8dd"
    );
  }

  face(
    m,
    [
      [-1.5, 6.5, -6],
      [1.5, 6.5, -6],
      [1.5, 6.5, 6],
      [-1.5, 6.5, 6],
    ],
    "#ef9eb6"
  );

  return m;
}

function makeDatabase() {
  const m = [];

  for (let i = 0; i < 3; i++) {
    const y = -12 + i * 11;

    tube(m, y, 14, 8, "#7199d4", 32);
    tube(m, y + 3.7, 14.4, 1.2, "#a1b9ec", 32);
    tube(m, y - 3.5, 13.7, 1, "#445e91", 32);

    face(
      m,
      [
        [5, y - 1.2, 13.3],
        [8, y - 1.2, 12.3],
        [8, y + 1.2, 12.3],
        [5, y + 1.2, 13.3],
      ],
      "#a1e4d6"
    );
  }

  tube(m, 15, 10, 1, "#526f9e", 32);
  tube(m, 15.6, 7, 0.5, "#91ace0", 32);

  return m;
}

function makeDiploma() {
  const m = [];

  tube(m, 0, 6, 45, "#d9dff2", 24);
  tube(m, -22.6, 4.5, 0.4, "#a2afd1", 24);
  tube(m, -22.9, 2.8, 0.4, "#687da8", 24);
  tube(m, 0, 6.5, 5, "#ed8da7", 24);

  face(
    m,
    [[-2, 2, 6], [2, 2, 6], [8, -10, 10], [3, -8, 10]],
    "#f39bae"
  );

  face(
    m,
    [[-2, 2, 6], [1, 2, 6], [-5, -10, 10], [-9, -12, 10]],
    "#d86d94"
  );

  return m;
}

function makeCheck() {
  const m = [];

  box(m, 0, 0, 0, 23, 23, 3, [
    "#55719f",
    "#425e89",
    "#334b72",
  ]);

  face(
    m,
    [
      [-8, 0, 1.7],
      [-5, 3, 1.7],
      [1, -3, 1.7],
      [-2, -6, 1.7],
    ],
    "#ff9dae"
  );

  face(
    m,
    [
      [-2, -6, 1.7],
      [-5, -3, 1.7],
      [6, 9, 1.7],
      [9, 6, 1.7],
    ],
    "#ff9dae"
  );

  return m;
}

function rotatePoint([x, y, z], ax, ay, az) {
  let c = Math.cos(ax);
  let s = Math.sin(ax);

  [y, z] = [
    y * c - z * s,
    y * s + z * c,
  ];

  c = Math.cos(ay);
  s = Math.sin(ay);

  [x, z] = [
    x * c + z * s,
    -x * s + z * c,
  ];

  c = Math.cos(az);
  s = Math.sin(az);

  return [
    x * c - y * s,
    x * s + y * c,
    z,
  ];
}

function createMeshRenderer(sceneWidth = 520) {
  const surface = document.createElement("canvas");

  const resolution = 1.5;

  const width = Math.round(sceneWidth * resolution);
  const height = Math.round(230 * resolution);

  surface.width = width;
  surface.height = height;

  const context = surface.getContext("2d");
  const image = context.createImageData(width, height);
  const pixels = image.data;

  const depth = new Float32Array(width * height);

  function triangle(a, b, c, r, g, blue, centerX, centerY) {
    const area =
      (b[0] - a[0]) * (c[1] - a[1]) -
      (b[1] - a[1]) * (c[0] - a[0]);

    if (Math.abs(area) < 0.001) return;

    const minX = Math.max(
      0,
      Math.floor(Math.min(a[0], b[0], c[0]))
    );

    const maxX = Math.min(
      width - 1,
      Math.ceil(Math.max(a[0], b[0], c[0]))
    );

    const minY = Math.max(
      0,
      Math.floor(Math.min(a[1], b[1], c[1]))
    );

    const maxY = Math.min(
      height - 1,
      Math.ceil(Math.max(a[1], b[1], c[1]))
    );

    const inv = 1 / area;

    const uX = ((c[1] - a[1]) * inv);
    const vX = -((b[1] - a[1]) * inv);

    for (let y = minY; y <= maxY; y++) {
      let u =
        (
          (minX + 0.5 - a[0]) * (c[1] - a[1]) -
          (y + 0.5 - a[1]) * (c[0] - a[0])
        ) * inv;

      let v =
        (
          (b[0] - a[0]) * (y + 0.5 - a[1]) -
          (b[1] - a[1]) * (minX + 0.5 - a[0])
        ) * inv;

      let index = y * width + minX;

      for (
        let x = minX;
        x <= maxX;
        x++, index++, u += uX, v += vX
      ) {
        if (u < 0 || v < 0 || u + v > 1) continue;

        const z =
          a[2] +
          u * (b[2] - a[2]) +
          v * (c[2] - a[2]);

        if (z <= depth[index]) continue;

        depth[index] = z;

        const offset = index * 4;

        const dx = (x - centerX) / 220;
        const dy = (y - centerY) / 180;

        const sheen =
          Math.max(0, 1 - Math.abs(dx + dy * 0.65 + 0.35) * 3) * 7;

        const brightness = Math.max(
          0.8,
          Math.min(1.15, 1.01 - dx * 0.065 - dy * 0.08)
        );

        pixels[offset] = r * brightness + sheen;
        pixels[offset + 1] = g * brightness + sheen;
        pixels[offset + 2] = blue * brightness + sheen * 1.3;
        pixels[offset + 3] = 255;
      }
    }
  }

  return {
    resolution,
    triangle,

    clear() {
      pixels.fill(0);
      depth.fill(0);
    },

    paint(ctx) {
      context.putImageData(image, 0, 0);
      ctx.drawImage(surface, 0, 0, sceneWidth, 230);
    },
  };
}

function drawMesh(
  renderer,
  mesh,
  cx,
  cy,
  angles,
  scale = 1,
  swing = 0
) {
  for (const { points, color, tassel } of mesh) {
    const p = points.map((v) => {
      let [x, y, z] = v;

      if (tassel && swing) {
        const dx = x - 27;
        const dy = y - 12;

        const c = Math.cos(swing);
        const s = Math.sin(swing);

        x = 27 + dx * c - dy * s;
        y = 12 + dx * s + dy * c;
      }

      return rotatePoint(
        [x * scale, y * scale, z * scale],
        ...angles
      );
    });

    const a = p[1].map((n, i) => n - p[0][i]);
    const b = p[2].map((n, i) => n - p[0][i]);

    const normal = [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];

    const len = Math.hypot(...normal) || 1;
    const sign = normal[2] < 0 ? -1 : 1;

    const light = Math.max(
      0,
      sign *
        (
          -0.35 * normal[0] +
          0.55 * normal[1] +
          0.76 * normal[2]
        ) / len
    );

    const value = parseInt(color.slice(1), 16);

    const spec =
      Math.pow(
        Math.max(
          0,
          sign *
            (
              -0.2 * normal[0] +
              0.3 * normal[1] +
              0.93 * normal[2]
            ) / len
        ),
        20
      ) * 32;

    const rim =
      Math.pow(1 - Math.abs(normal[2]) / len, 2) * 12;

    const shade = 0.53 + 0.53 * light;

    const rgb = [
      value >> 16,
      (value >> 8) & 255,
      value & 255,
    ].map((n, i) =>
      Math.min(
        255,
        Math.round(n * shade + spec + rim * [0.8, 0.9, 1.5][i])
      )
    );

    const projected = p.map(([x, y, z]) => {
      const k = 750 / (750 - z);

      return [
        (cx + x * k) * renderer.resolution,
        (cy - y * k) * renderer.resolution,
        1 / (750 - z),
      ];
    });

    for (let i = 1; i < projected.length - 1; i++) {
      renderer.triangle(
        projected[0],
        projected[i],
        projected[i + 1],
        ...rgb,
        cx * renderer.resolution,
        cy * renderer.resolution
      );
    }
  }
}
function drawCircuitBackdrop(ctx, width, time) {
  const spread = width / 520;

  ctx.save();

  // Perspective grid fades into the banner behind the objects.
  const grid = ctx.createLinearGradient(0, 120, 0, 230);

  grid.addColorStop(0, "rgba(144,177,252,0)");
  grid.addColorStop(0.58, "rgba(144,177,252,.13)");
  grid.addColorStop(1, "rgba(144,177,252,0)");

  ctx.strokeStyle = grid;
  ctx.lineWidth = 0.7;
  ctx.beginPath();

  for (let i = -8; i <= 20; i++) {
    ctx.moveTo(width * 0.52, 113);
    ctx.lineTo(width * i / 12, 230);
  }

  for (const y of [132, 143, 156, 171, 188, 208, 230]) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }

  ctx.stroke();

  // Fine circuit routes link the chip, editor and database visually.
  const routes = [
    [[298, 72], [314, 72], [326, 60], [326, 49], [340, 35]],
    [[317, 104], [337, 104], [348, 93], [367, 93], [367, 104]],
    [[367, 126], [367, 140], [384, 157], [405, 157]],
    [[148, 108], [171, 108], [183, 120], [200, 120]],
  ];

  for (let routeIndex = 0; routeIndex < routes.length; routeIndex++) {
    const points = routes[routeIndex].map(([x, y]) => [
      x * spread,
      y,
    ]);

    ctx.beginPath();

    points.forEach(([x, y], i) =>
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
    );

    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    ctx.strokeStyle =
      routeIndex % 2
        ? "rgba(183,155,221,.29)"
        : "rgba(132,183,231,.29)";

    ctx.lineWidth = 1;
    ctx.stroke();

    for (const [x, y] of [
      points[0],
      points[points.length - 1],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    const lengths = points.slice(1).map(([x, y], i) =>
      Math.hypot(
        x - points[i][0],
        y - points[i][1]
      )
    );

    const total = lengths.reduce((sum, n) => sum + n, 0);
    const phase = (time * 0.16 + routeIndex * 0.23) % 1;

    let distance = phase * total;

    for (let i = 0; i < lengths.length; i++) {
      if (distance > lengths[i]) {
        distance -= lengths[i];
        continue;
      }

      const f = lengths[i] ? distance / lengths[i] : 0;

      const x =
        points[i][0] +
        (points[i + 1][0] - points[i][0]) * f;

      const y =
        points[i][1] +
        (points[i + 1][1] - points[i][1]) * f;

      const alpha = Math.sin(Math.PI * phase) * 0.8;

      const light = ctx.createRadialGradient(
        x, y, 0,
        x, y, 7
      );

      light.addColorStop(
        0,
        "rgba(164,222,255," + alpha + ")"
      );

      light.addColorStop(
        0.3,
        "rgba(144,177,252," + alpha * 0.4 + ")"
      );

      light.addColorStop(
        1,
        "rgba(144,177,252,0)"
      );

      ctx.fillStyle = light;
      ctx.fillRect(x - 7, y - 7, 14, 14);

      break;
    }
  }

  ctx.restore();
}
function TechLeadArtwork() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (!ctx) return;

    let sceneWidth = 520;
    let renderer = createMeshRenderer(sceneWidth);

    const meshes = {
      laptop: makeLaptop(),
      cap: makeCap(),
      book: makeBook("#819de4"),
      book2: makeBook("#ed91a9"),
      page: makeTurningPage(),
      pencil: makePencil(),
      diploma: makeDiploma(),
      check: makeCheck(),
      chip: makeChip(),
      database: makeDatabase(),
    };

    const motion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    let frame = 0;
    let last = -100;
    let start = 0;
    let elapsed = 0;

    let pointerX = 0;
    let pointerY = 0;
    let targetX = 0;
    let targetY = 0;
    let visible = true;

    function onPointer(event) {
      const rect = canvas.getBoundingClientRect();

      targetX = (
        (event.clientX - rect.left) / rect.width - 0.5
      ) * 2;

      targetY = (
        (event.clientY - rect.top) / rect.height - 0.5
      ) * 2;
    }

    function onLeave() {
      targetX = 0;
      targetY = 0;
    }

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();

      if (!rect.width || !rect.height) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));

      const nextSceneWidth = Math.max(
        520,
        Math.min(
          1400,
          Math.round((rect.width / rect.height) * 230)
        )
      );

      if (
        canvas.width === width &&
        canvas.height === height &&
        sceneWidth === nextSceneWidth
      ) {
        return;
      }

      if (sceneWidth !== nextSceneWidth) {
        sceneWidth = nextSceneWidth;
        renderer = createMeshRenderer(sceneWidth);
      }

      canvas.width = width;
      canvas.height = height;

      draw(elapsed);
    }

    function draw(t) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const k = Math.min(
        canvas.width / sceneWidth,
        canvas.height / 230
      );

      const spread = sceneWidth / 520;

      ctx.setTransform(
        k,
        0,
        0,
        k,
        (canvas.width - sceneWidth * k) / 2,
        (canvas.height - 230 * k) / 2
      );

      drawCircuitBackdrop(ctx, sceneWidth, t);

      // Atmospheric lighting and glowing background.
      ctx.save();
      ctx.scale(spread, 1);

      [
        [270, 137, 190, "145,157,245", 0.19],
        [410, 65, 100, "244,131,164", 0.12],
        [105, 161, 90, "125,175,246", 0.12],
      ].forEach(([x, y, r, color, alpha]) => {
        const glow = ctx.createRadialGradient(
          x, y, 0,
          x, y, r
        );

        glow.addColorStop(
          0,
          "rgba(" + color + "," + alpha + ")"
        );

        glow.addColorStop(
          1,
          "rgba(" + color + ",0)"
        );

        ctx.fillStyle = glow;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      });

      // Flowing gradient ribbon.
      const wave = Math.sin(t * 0.5) * 3;

      for (let band = 0; band < 17; band++) {
        const offset = (band - 8) * 0.9;

        const ribbon = ctx.createLinearGradient(
          0, 170,
          520, 70
        );

        const shine =
          0.13 + 0.22 * Math.sin((band / 16) * Math.PI);

        ribbon.addColorStop(
          0,
          "rgba(132,157,226,.04)"
        );

        ribbon.addColorStop(
          0.34,
          "rgba(133,170,239," + shine + ")"
        );

        ribbon.addColorStop(
          0.57,
          "rgba(188,159,226," + shine + ")"
        );

        ribbon.addColorStop(
          0.8,
          "rgba(244,131,164," + shine + ")"
        );

        ribbon.addColorStop(
          1,
          "rgba(132,157,226,.04)"
        );

        ctx.beginPath();

        ctx.moveTo(-15, 175 + offset);

        ctx.bezierCurveTo(
          80, 204 + offset,
          110, 112 + offset + wave,
          205, 148 + offset
        );

        ctx.bezierCurveTo(
          314, 193 + offset + wave,
          370, 172 + offset,
          425, 118 + offset
        );

        ctx.bezierCurveTo(
          469, 76 + offset,
          492, 77 + offset,
          535, 88 + offset
        );

        ctx.strokeStyle = ribbon;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // Chip glow.
      const sin = Math.sin;
      const cos = Math.cos;

      const chipLight = 0.15 + 0.035 * sin(t * 1.7);

      const chipGlow = ctx.createRadialGradient(
        340, 30, 1,
        340, 30, 32
      );

      chipGlow.addColorStop(
        0,
        "rgba(126,216,223," + chipLight + ")"
      );

      chipGlow.addColorStop(
        1,
        "rgba(126,216,223,0)"
      );

      ctx.fillStyle = chipGlow;
      ctx.fillRect(308, 0, 64, 62);

      // Soft light below the laptop.
      ctx.save();

      ctx.translate(267, 196);
      ctx.scale(76, 10);

      const pool = ctx.createRadialGradient(
        0, 0, 0.1,
        0, 0, 1
      );

      pool.addColorStop(
        0,
        "rgba(143,174,255,.28)"
      );

      pool.addColorStop(
        0.55,
        "rgba(175,146,232,.12)"
      );

      pool.addColorStop(
        1,
        "rgba(175,146,232,0)"
      );

      ctx.fillStyle = pool;
      ctx.fillRect(-1, -1, 2, 2);

      ctx.restore();

      // Moving highlight on the ribbon.
      const travel = (t * 0.11) % 1;
      const tx = travel * 520;
      const ty =
        155 - 48 * travel +
        22 * sin(travel * Math.PI * 3);

      const glint = ctx.createRadialGradient(
        tx, ty, 0,
        tx, ty, 9
      );

      glint.addColorStop(
        0,
        "rgba(255,219,232,.85)"
      );

      glint.addColorStop(
        0.25,
        "rgba(244,153,186,.35)"
      );

      glint.addColorStop(
        1,
        "rgba(244,153,186,0)"
      );

      ctx.fillStyle = glint;
      ctx.fillRect(tx - 9, ty - 9, 18, 18);

      // Object shadows.
      [
        [100, 192, 39, 6],
        [267, 189, 62, 8],
        [143, 82, 30, 5],
        [432, 79, 33, 5],
      ].forEach(([x, y, rx, ry]) => {
        ctx.save();

        ctx.translate(x, y);
        ctx.scale(rx, ry);

        const shadow = ctx.createRadialGradient(
          0, 0, 0,
          0, 0, 1
        );

        shadow.addColorStop(
          0,
          "rgba(5,10,25,.45)"
        );

        shadow.addColorStop(
          1,
          "rgba(5,10,25,0)"
        );

        ctx.fillStyle = shadow;
        ctx.fillRect(-1, -1, 2, 2);

        ctx.restore();
      });

      ctx.restore();

      renderer.clear();

      // Mouse movement changes the 3D viewing angle.
      pointerX += (targetX - pointerX) * 0.045;
      pointerY += (targetY - pointerY) * 0.045;

      function place(
        mesh,
        x,
        y,
        angles,
        scale = 1,
        swing = 0,
        depth = 1
      ) {
        const size =
          1 + Math.min(0.2, (spread - 1) * 0.18);

        drawMesh(
          renderer,
          mesh,
          x * spread + pointerX * depth * 3,
          y + pointerY * depth * 2,
          [
            angles[0] + pointerY * depth * 0.035,
            angles[1] + pointerX * depth * 0.055,
            angles[2],
          ],
          scale * size,
          swing
        );
      }

      const smooth = (n) => {
        const v = Math.max(0, Math.min(1, n));
        return v * v * (3 - 2 * v);
      };

      // Floating objects.
      place(
        meshes.check,
        48,
        103,
        [0.15, 0.3, 0.12 + sin(t * 0.8) * 0.04],
        1.18,
        0,
        0.5
      );

      place(
        meshes.cap,
        144 + 3 * sin(t * 0.45),
        54 + 2 * cos(t * 0.6),
        [
          0.48 + sin(t * 0.7) * 0.07,
          -0.3 + sin(t * 0.45) * 0.22,
          -0.12,
        ],
        1.3,
        sin(t * 1.4) * 0.14,
        0.8
      );

      place(
        meshes.chip,
        340,
        31,
        [0.6, -0.28 + sin(t * 0.65) * 0.08, 0.12],
        0.87,
        0,
        0.7
      );

      place(
        meshes.database,
        367,
        111,
        [0.5, -0.2 + sin(t * 0.5) * 0.06, -0.1],
        1.02,
        0,
        0.9
      );

      // Animated book pages.
      const bookCycle = t % 16;

      const turn =
        smooth((bookCycle - 2) / 2) *
        (1 - smooth((bookCycle - 5) / 2));

      const secondTurn =
        smooth((bookCycle - 9) / 2) *
        (1 - smooth((bookCycle - 12) / 2));

      const secondBookAngles = [
        0.5,
        -0.38 + sin(t * 0.55) * 0.1,
        0.15 + sin(t * 0.55) * 0.05,
      ];

      place(
        meshes.book2,
        432,
        49,
        secondBookAngles,
        1.2,
        0,
        0.7
      );

      place(
        turnPage(meshes.page, Math.PI * secondTurn),
        432,
        49,
        secondBookAngles,
        1.2,
        0,
        0.7
      );

      const bookAngles = [
        0.55 + sin(t * 0.75) * 0.045,
        -0.32,
        -0.13 + sin(t * 0.6) * 0.045,
      ];

      const bookX = 99 + cos(t * 0.6) * 1.5;

      place(
        meshes.book,
        bookX,
        169,
        bookAngles,
        1.28,
        0,
        1.1
      );

      place(
        turnPage(meshes.page, Math.PI * turn),
        bookX,
        169,
        bookAngles,
        1.28,
        0,
        1.1
      );

      // Laptop animation.
      const laptopAngles = [
        0.47,
        -0.32 + sin(t * 0.35) * 0.065,
        -0.12 + sin(t * 0.5) * 0.018,
      ];

      place(
        meshes.laptop,
        267,
        147,
        laptopAngles,
        1.34,
        0,
        1
      );

      place(
        makeScreenGlint((1 - cos(t * 0.8)) / 2),
        267,
        147,
        laptopAngles,
        1.34,
        0,
        1
      );

      place(
        meshes.diploma,
        395 + 2 * sin(t * 0.65),
        186,
        [0.55, -0.2, 1.06 + sin(t * 0.65) * 0.1],
        1.25,
        0,
        0.85
      );

      place(
        meshes.pencil,
        474,
        128,
        [0.15, 0.2 + sin(t * 0.9) * 0.4, -0.52],
        1.35,
        0,
        0.8
      );

      renderer.paint(ctx);

      // Sparkles.
      [
        [28, 49],
        [202, 24],
        [355, 38],
        [490, 64],
        [456, 186],
        [180, 196],
      ].forEach(([x, y], i) => {
        x *= spread;

        const r = 3.5 + 1.4 * sin(t * 1.5 + i * 1.7);

        const sparkle = ctx.createRadialGradient(
          x, y, 0,
          x, y, r * 3
        );

        sparkle.addColorStop(
          0,
          "rgba(255,208,226,.35)"
        );

        sparkle.addColorStop(
          1,
          "rgba(255,208,226,0)"
        );

        ctx.fillStyle = sparkle;
        ctx.fillRect(
          x - r * 3,
          y - r * 3,
          r * 6,
          r * 6
        );

        ctx.fillStyle =
          "rgba(247,188,211," +
          (0.55 + 0.2 * cos(t * 1.5 + i)) +
          ")";

        ctx.beginPath();

        ctx.moveTo(x, y - r * 1.7);
        ctx.lineTo(x + r * 0.45, y - r * 0.45);
        ctx.lineTo(x + r * 1.4, y);
        ctx.lineTo(x + r * 0.45, y + r * 0.45);
        ctx.lineTo(x, y + r * 1.7);
        ctx.lineTo(x - r * 0.45, y + r * 0.45);
        ctx.lineTo(x - r * 1.4, y);
        ctx.lineTo(x - r * 0.45, y - r * 0.45);

        ctx.closePath();
        ctx.fill();
      });
    }

    function animate(now) {
      if (!visible || document.hidden) return;

      if (!start) start = now;

      if (now - last >= 32) {
        elapsed = (now - start) / 1000;
        draw(elapsed);
        last = now;
      }

      frame = requestAnimationFrame(animate);
    }

    function updateMotion() {
      cancelAnimationFrame(frame);

      if (motion.matches) {
        draw(0);
      } else {
        start = 0;
        last = -100;
        frame = requestAnimationFrame(animate);
      }
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas.parentElement);

    function resume() {
      cancelAnimationFrame(frame);

      if (
        visible &&
        !document.hidden &&
        !motion.matches
      ) {
        start = 0;
        last = -100;
        frame = requestAnimationFrame(animate);
      }
    }

    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    });

    visibility.observe(canvas.parentElement);

    canvas.addEventListener("pointermove", onPointer);
    canvas.addEventListener("pointerleave", onLeave);

    document.addEventListener("visibilitychange", resume);

    resize();
    updateMotion();

    motion.addEventListener("change", updateMotion);

    return () => {
      cancelAnimationFrame(frame);

      observer.disconnect();
      visibility.disconnect();

      canvas.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("pointerleave", onLeave);

      document.removeEventListener("visibilitychange", resume);

      motion.removeEventListener("change", updateMotion);
    };
  }, []);

  return (
    <div className="tl-art" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}

function EmptyState({ icon: Icon, title, message }) {
  return (
    <div className="tl-empty">
      <span className="tl-empty-icon">
        <Icon size={25} />
      </span>
      <strong>{title}</strong>
      <p>{message}</p>
    </div>
  );
}

export default function Home({
  profileMode = false,
  taskMode = false,
  projectsMode = false,
  userName,
  onNavigate,
  onLogout,
  onSwitchWelcome,
  onAssignTasks,
  onViewProjects,
  onViewDeadlines,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const activeLabel = profileMode ? "My Profile" : taskMode ? "Assign Tasks" : projectsMode ? "My Projects" : "Home";
  const user = readUser();

  const displayName = userName || user?.name || "Tech Lead";

  const [collapsed, setCollapsed] = useState(() =>
    window.matchMedia("(max-width: 850px)").matches
  );
  const [theme, setTheme] = useState(readTheme);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);

  useEffect(() => {
    if (!accountOpen) return;
    function closeOutside(event) {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setAccountOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Theme remains active in memory.
    }
  }, [theme]);

  useEffect(() => {
    if (profileMode || taskMode) return;
    const auth = token();

    if (!auth) {
      setLoading(false);
      setError("Please sign in again to view your assigned projects.");
      return;
    }

    const controller = new AbortController();

    async function fetchDashboard() {
      try {
        const response = await fetch(
          `${API_URL}/api/tech-lead/dashboard`,
          {
            headers: { Authorization: `Bearer ${auth}` },
            signal: controller.signal,
          }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.message ||
            `Dashboard API is not available (${response.status}).`
          );
        }

        setProjects(Array.isArray(data.projects) ? data.projects : []);
        setError("");
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message || "Unable to load dashboard data.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchDashboard();
    return () => controller.abort();
  }, [profileMode, taskMode, projectsMode]);

  const totals = useMemo(() => {
    const memberIds = new Set();
    const leadIds = new Set();

    projects.forEach((project) => {
      (project.members || []).forEach((member) => {
        const id =
          member.user?.user_id ??
          member.user?.userId ??
          member.userId;

        if (id != null) {
          const role = String(member.role || "").toUpperCase();

          if (role.includes("TEAM_LEAD")) {
            leadIds.add(id);
          } else {
            memberIds.add(id);
          }
        }
      });
    });

    return {
      projects: projects.length,
      members: memberIds.size,
      leads: leadIds.size,
    };
  }, [projects]);

  const deadlines = useMemo(() => {
    return projects
      .flatMap((project) => [
        ...(project.deadline
          ? [{
              id: `${project.project_id || project.projectId}-project`,
              title: project.project_name || project.projectName,
              project: project.project_name || project.projectName,
              date: project.deadline,
              priority: "Project",
            }]
          : []),
        ...(project.phases || []).map((phase) => ({
          id: phase.phase_id || phase.phaseId,
          title: phase.phase_name || phase.phaseName,
          project: project.project_name || project.projectName,
          date: phase.deadline,
          priority: "Phase",
        })),
      ])
      .filter((item) => item.date)
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 4);
  }, [projects]);

  function go(label, path) {
    setNoticeOpen(false);
    onNavigate?.(label);

    if (label === "Log Out") {
      onLogout?.();
      return;
    }

    if (path) navigate(path);
  }

  function logout() {
    if (onLogout) {
      onLogout();
    } else {
      localStorage.removeItem("token");
      sessionStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/login", { replace: true });
    }
  }

  return (
    <div
      className={`tl-dashboard ${collapsed ? "tl-collapsed" : ""}`}
      data-theme={theme}
      onClickCapture={animateClickedIcon}
    >
      <aside className="tl-sidebar">
        <div className="tl-brand">
          <button
            className="tl-menu-button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Menu size={23} />
          </button>

          {!collapsed && (
            <div className="tl-brand-lockup">
              <NexusMark />
              <div>
                <strong>NEXUS.<em>erp</em></strong>
                <small>TECH LEAD PORTAL</small>
              </div>
            </div>
          )}
        </div>

        <nav className="tl-nav" aria-label="Tech Lead navigation">
          {NAV_ITEMS.map(({ label, icon: Icon, path }) => (
            <button
              key={label}
              className={label === activeLabel ? "tl-active" : ""}
              onClick={() => go(label, path)}
              title={collapsed ? label : undefined}
              aria-current={label === activeLabel ? "page" : undefined}
            >
              <Icon size={22} />
              {!collapsed && <span>{label}</span>}
            </button>
          ))}
        </nav>

        {!collapsed && <SidebarArtwork />}

        <button
          className="tl-logout"
          onClick={logout}
          title={collapsed ? "Log Out" : undefined}
        >
          <LogOut size={21} />
          {!collapsed && <span>Log Out</span>}
        </button>
      </aside>

      <main className="tl-main">
        <header className="tl-topbar">
          <div className="tl-topbar-spacer">
            {(profileMode || taskMode || projectsMode) && <span className="tl-profile-crumb">Workspace <span>›</span> <b>{profileMode ? "My Profile" : projectsMode ? "My Projects" : "Task Studio"}</b></span>}
          </div>

          <div className="tl-top-actions">
            <div className="tl-notice-wrap">
              <button
                className="tl-round-button"
                aria-label="Notifications"
                onClick={() => setNoticeOpen((value) => !value)}
              >
                <Bell size={19} />
              </button>

              {noticeOpen && (
                <div className="tl-notice-pop">
                  <strong>Notifications</strong>
                  <p>No new notifications.</p>
                </div>
              )}
            </div>

            <button
              className="tl-round-button tl-theme-toggle"
              onClick={() =>
                setTheme((value) =>
                  value === "midnight" ? "silver" : "midnight"
                )
              }
              aria-label={`Switch to ${
                theme === "midnight" ? "Ice Silver sun" : "Midnight moon"
              } theme`}
              title={
                theme === "midnight"
                  ? "Switch to Ice Silver"
                  : "Switch to Midnight"
              }
            >
              {theme === "midnight" ? (
                <Moon size={19} />
              ) : (
                <Sun size={20} />
              )}
            </button>

            <span className="tl-top-divider" />

            {taskMode || profileMode || projectsMode ? <div className="tl-account-wrap" ref={accountRef}>
              <button className="tl-user-chip" onClick={() => setAccountOpen((open) => !open)}
                aria-expanded={accountOpen} aria-label={`Account menu for ${displayName}`}>
                <span className="tl-user-avatar">{user?.profileImage
                  ? <img src={user.profileImage} alt="" /> : <UserRound size={18} />}</span>
                <span className="tl-account-name"><b>{displayName}</b><small>Tech Lead</small></span>
                <ChevronDown size={15} />
              </button>
              {accountOpen && <div className="tl-account-menu">
                <button onClick={() => { setAccountOpen(false); go("My Profile", "/tech-lead/profile"); }}><UserRound size={16} /> My Profile</button>
                <button onClick={() => { setAccountOpen(false); logout(); }}><LogOut size={16} /> Log Out</button>
              </div>}
            </div> : <button
              className="tl-user-chip"
              onClick={() => go("My Profile", "/tech-lead/profile")}
            >
              <span className="tl-user-avatar">
                <UserRound size={18} />
              </span>
              <b>{displayName}</b>
              <ChevronDown size={15} />
            </button>}
          </div>
        </header>

        <div className="tl-page-enter" key={location.pathname}>
        {profileMode ? <TechLeadProfile /> : taskMode ? <TaskStudio /> : projectsMode ? <ProjectWorkspace projects={projects} loading={loading} error={error} /> : <>
        <div className="tl-action-row">
          <button
            className="tl-primary-button"
            onClick={() =>
              onAssignTasks
                ? onAssignTasks()
                : go("Assign Tasks", "/tech-lead/assign-tasks")
            }
          >
            <ClipboardCheck size={18} />
            Assign Tasks
          </button>

          <button
            className="tl-secondary-button"
            onClick={() =>
              onSwitchWelcome ? onSwitchWelcome() : navigate("/")
            }
          >
            <ArrowLeftRight size={18} />
            Switch to Welcome Page
          </button>
        </div>

        <section className="tl-welcome-card">
          <div className="tl-welcome-copy">
            <h1>
              Welcome, <span>{displayName}</span>{" "}
              <span className="tl-wave">👋</span>
            </h1>
            <p>
              Oversee projects, manage deadlines and monitor team progress.
            </p>
          </div>

          <TechLeadArtwork />
        </section>

        <section className="tl-stats" aria-label="Dashboard overview">
          <article className="tl-stat tl-stat-projects">
            <span className="tl-stat-icon">
              <FolderKanban size={30} />
            </span>
            <div>
              <small>Total Projects</small>
              <strong>{loading ? "—" : totals.projects}</strong>
            </div>
          </article>

          <article className="tl-stat tl-stat-members">
            <span className="tl-stat-icon">
              <Users size={31} />
            </span>
            <div>
              <small>Total Team Members</small>
              <strong>{loading ? "—" : totals.members}</strong>
            </div>
          </article>

          <article className="tl-stat tl-stat-leads">
            <span className="tl-stat-icon">
              <UserCog size={30} />
            </span>
            <div>
              <small>Total Team Leads</small>
              <strong>{loading ? "—" : totals.leads}</strong>
            </div>
          </article>
        </section>

        <div className="tl-content-grid">
          <section className="tl-card">
            <div className="tl-card-heading">
              <h2>
                <FolderKanban size={21} />
                My Projects
              </h2>
              <button
                className="tl-view-all"
                onClick={() =>
                  onViewProjects
                    ? onViewProjects()
                    : go("My Projects", "/tech-lead/projects")
                }
              >
                View All <ArrowRight size={16} />
              </button>
            </div>

            {loading ? (
              <EmptyState
                icon={FolderKanban}
                title="Loading projects"
                message="Fetching your assigned project information."
              />
            ) : projects.length ? (
              <div className="tl-project-list">
                {projects.slice(0, 4).map((project, i) => (
                  <article
                    className="tl-project-item"
                    key={project.project_id || project.projectId || i}
                  >
                    <span className="tl-project-icon">
                      <FolderKanban size={24} />
                    </span>

                    <div className="tl-project-info">
                      <strong>
                        {project.project_name ||
                          project.projectName ||
                          "Untitled project"}
                      </strong>
                      <p>
                        {project.project_id || project.projectId || "Project"}
                      </p>
                      <small>
                        <CalendarDays size={13} />
                        Deadline: {dateLabel(project.deadline)}
                      </small>
                    </div>

                    <span className="tl-status">
                      {String(project.status || "Active").replaceAll("_", " ")}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FolderKanban}
                title="No project information yet"
                message={
                  error || "Your assigned projects will appear here."
                }
              />
            )}
          </section>

          <section className="tl-card">
            <div className="tl-card-heading">
              <h2>
                <CalendarDays size={21} />
                Upcoming Deadlines
              </h2>
              <button
                className="tl-view-all"
                onClick={() =>
                  onViewDeadlines
                    ? onViewDeadlines()
                    : go("Deadlines", "/tech-lead/deadlines")
                }
              >
                View All <ArrowRight size={16} />
              </button>
            </div>

            {deadlines.length ? (
              <div className="tl-deadline-list">
                {deadlines.map((item) => (
                  <article className="tl-deadline-item" key={item.id}>
                    <div>
                      <strong>{item.title}</strong>
                      <p>
                        {item.project} · {item.priority}
                      </p>
                    </div>
                    <span className="tl-deadline-date">
                      <CalendarDays size={15} />
                      {dateLabel(item.date)}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Clock3}
                title="No upcoming deadlines"
                message="Upcoming project and phase deadlines will appear here."
              />
            )}
          </section>
        </div>

        <section className="tl-card tl-activity-card">
          <div className="tl-card-heading">
            <h2>
              <Activity size={22} />
              Recent Team Activity
            </h2>
            <span className="tl-activity-note">
              Project updates &amp; submissions
            </span>
          </div>

          <EmptyState
            icon={CheckCircle2}
            title="Activity feed is getting ready"
            message="Team updates, task changes and proof submissions will appear here when the activity API is connected."
          />
        </section>
        </>}
        </div>
      </main>
    </div>
  );
}
