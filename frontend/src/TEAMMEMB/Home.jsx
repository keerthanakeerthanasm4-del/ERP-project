import Tasks from "./Tasks.jsx";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Bell, ChevronDown, CircleAlert, CircleCheck, ClipboardList,
  CalendarDays, Code2, Database, FileText, Monitor, Settings, Clock3, FolderOpen, History, House, ListChecks, Menu, Moon, Sun,
  UserRound, UsersRound,
} from "lucide-react";
import "./Home.css";
import { API_URL } from "../api.js";

// Shared by every Team Member layout, including the standalone Checklist shell.
const teamMemberNavigationRelief = `
.tm-dashboard[data-theme] {
  --tm-nav-highlight: color-mix(in srgb, var(--n-raised) 75%, white);
  --tm-nav-shadow: color-mix(in srgb, var(--n-muted) 34%, transparent);
  --tm-nav-edge: color-mix(in srgb, var(--n-muted) 25%, var(--n-nav));
}
.tm-dashboard[data-theme="dark"] {
  --tm-nav-highlight: color-mix(in srgb, var(--n-action) 22%, transparent);
  --tm-nav-shadow: color-mix(in srgb, var(--n-base) 75%, transparent);
  --tm-nav-edge: color-mix(in srgb, var(--n-base) 82%, black);
}
.tm-dashboard[data-theme] .tm-sidebar {
  background: linear-gradient(165deg, var(--n-raised), var(--n-nav) 42%, var(--n-base));
  box-shadow: inset -2px 0 3px var(--tm-nav-edge), 3px 0 12px var(--tm-nav-shadow);
}
.tm-dashboard[data-theme="silver"] .tm-sidebar {
  background: linear-gradient(165deg, var(--n-raised), var(--n-nav) 48%, var(--n-base));
}
.tm-dashboard[data-theme] :is(.tm-collapse, .tm-nav button, .tm-header .tm-icon-button, .tm-header .tm-user-button) {
  border: 1px solid transparent;
  border-radius: 13px;
  transition: background .2s ease, box-shadow .2s ease, transform .15s ease;
}
.tm-dashboard[data-theme] :is(.tm-collapse, .tm-header .tm-icon-button, .tm-header .tm-user-button, .tm-nav button.tm-active) {
  border-color: var(--n-border);
  background: linear-gradient(145deg, var(--n-raised), var(--n-nav));
  box-shadow: inset 1px 1px 2px var(--tm-nav-highlight), inset -1px -2px 3px var(--tm-nav-edge), 0 3px 6px var(--tm-nav-shadow);
}
.tm-dashboard[data-theme] .tm-nav button.tm-active {
  background: linear-gradient(145deg, color-mix(in srgb, var(--n-accent) 35%, var(--n-raised)), var(--n-nav));
}
.tm-dashboard[data-theme="silver"] .tm-nav button.tm-active {
  background: linear-gradient(145deg, color-mix(in srgb, var(--n-accent) 28%, var(--n-raised)), var(--n-nav));
}
.tm-dashboard[data-theme] .tm-nav button.tm-active::before { display: none; }
.tm-dashboard[data-theme] :is(.tm-collapse, .tm-nav button, .tm-header .tm-icon-button, .tm-header .tm-user-button):hover {
  border-color: var(--n-border);
  background: linear-gradient(145deg, var(--n-raised), var(--n-nav));
  box-shadow: inset 1px 1px 2px var(--tm-nav-highlight), inset -1px -2px 3px var(--tm-nav-edge), 0 4px 8px var(--tm-nav-shadow);
}
.tm-dashboard[data-theme] :is(.tm-collapse, .tm-nav button, .tm-header .tm-icon-button, .tm-header .tm-user-button):active {
  transform: translateY(1px);
  box-shadow: inset 1px 2px 4px var(--tm-nav-shadow), inset -1px -1px 2px var(--tm-nav-highlight);
}
.tm-dashboard[data-theme="silver"] .tm-nav button.tm-active,
.tm-dashboard[data-theme="silver"] .tm-nav button.tm-active:hover {
  background: var(--n-ink);
  color: var(--n-base);
  border-color: var(--n-ink);
}
.tm-dashboard[data-theme="silver"] .tm-nav button.tm-active svg {
  color: var(--n-base);
  filter: none;
}
.tm-dashboard[data-theme] .tm-header .tm-avatar {
  background: linear-gradient(145deg, var(--n-raised), var(--n-nav));
  box-shadow: inset 1px 1px 2px var(--tm-nav-highlight), 0 2px 4px var(--tm-nav-shadow);
}
@media (prefers-reduced-motion: reduce) {
  .tm-dashboard[data-theme] :is(.tm-collapse, .tm-nav button, .tm-header .tm-icon-button, .tm-header .tm-user-button) { transition: none; }
}
`;

// The module is imported by the app shell. Keep these rules available during
// direct navigation and route changes, with selectors limited to Team Member.
if (typeof document !== "undefined") {
  const id = "tm-navigation-relief";
  const style = document.getElementById(id) || document.createElement("style");
  style.id = id;
  style.textContent = teamMemberNavigationRelief;
  if (!style.isConnected) document.head.appendChild(style);
  if (import.meta.hot) import.meta.hot.dispose(() => style.remove());
}

// Self-contained Home artwork and colour mode.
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


function NexusTree({ embedded = false }) {
  const nodes = [[659,160,43],[479,230,40],[836,230,40],[338,344,39],
    [977,344,39],[247,498,39],[1068,498,39],[521,425,39],
    [794,425,39],[317,642,39],[997,642,39]];
  const branch = "M350 383 Q362 455 435 500 Q599 574 598 681 V729 Q598 843 488 843 H362 M291 498 H434 M521 464 V550 M350 614 Q424 508 520 550 M490 843 Q438 881 432 923 M659 788 Q651 850 583 890 Q534 923 534 967";
  const mark = (
      <g fill="none" stroke="currentColor" strokeWidth="23" strokeLinecap="round" strokeLinejoin="round">
        <path d="M659 203 V1005 M509 259 L659 410 L805 259"/>
        <path d={branch}/>
        <path d={branch} transform="translate(1316 0) scale(-1 1)"/>
        {nodes.map(([cx,cy,r]) => <circle key={cx + "-" + cy} cx={cx} cy={cy} r={r}/>)}
      </g>
  );
  return embedded ? mark : (
    <svg viewBox="185 95 950 935" className="tm-tree" aria-hidden="true">{mark}</svg>
  );
}

function TeamBanner({
  projectName,
  tagline = "Manage • Track • Collaborate • Succeed",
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
    <section className="tm-banner" ref={bannerRef}>
      <div className="tm-banner-copy" ref={copyRef}>
        <h1 title={title}>{title}</h1>
<p>{tagline}</p>
        <span className="tm-role"><UsersRound size={21}/> Role: Team Member</span>
      </div>
    <div className="tm-education-art" aria-hidden="true">
      <style>{`
.tm-education-art {
  --edu-hi: color-mix(in srgb, var(--n-action) 62%, var(--n-text));
  --edu-mid: color-mix(in srgb, var(--n-action) 55%, var(--n-raised));
  --edu-low: color-mix(in srgb, var(--n-muted) 65%, var(--n-nav));
  --edu-deep: var(--n-nav);
  --edu-paper: color-mix(in srgb, var(--n-action) 54%, var(--n-raised));
  --edu-paper-shade: color-mix(in srgb, var(--n-action) 38%, var(--n-raised));
  --edu-accent: var(--n-accent);
  flex: 1 1 0;
  align-self: stretch;
  display: grid;
  place-items: center;
  min-width: 0;
  overflow: hidden;
  pointer-events: none;
}
.tm-dashboard[data-theme="silver"] .tm-education-art {
  --edu-hi: color-mix(in srgb, var(--n-raised) 75%, var(--n-text));
  --edu-mid: color-mix(in srgb, var(--n-muted) 65%, var(--n-raised));
  --edu-low: var(--n-text);
  --edu-deep: var(--n-text);
  --edu-paper: var(--n-raised);
  --edu-paper-shade: var(--n-base);
}
.tm-dashboard.tm-home-page[data-theme="dark"] {
  --tm-relief-top: color-mix(in srgb, var(--n-action) 22%, transparent);
  --tm-relief-edge: color-mix(in srgb, var(--n-base) 82%, black);
  --tm-relief-shadow: color-mix(in srgb, var(--n-base) 75%, transparent);
}
.tm-dashboard.tm-home-page[data-theme="dark"] .tm-stat,
.tm-dashboard.tm-home-page[data-theme="dark"] .tm-card {
  box-shadow: inset 1px 2px 2px var(--tm-relief-top),
    inset -1px -3px 4px var(--tm-relief-edge),
    0 3px 0 color-mix(in srgb, var(--n-nav) 70%, var(--n-base)),
    0 9px 20px var(--tm-relief-shadow);
}
.tm-dashboard.tm-home-page[data-theme="dark"] .tm-stat:hover,
.tm-dashboard.tm-home-page[data-theme="dark"] .tm-card:hover {
  box-shadow: inset 1px 2px 2px var(--tm-relief-top),
    inset -1px -3px 4px var(--tm-relief-edge), 0 12px 25px var(--tm-relief-shadow);
}
.tm-dashboard.tm-home-page[data-theme="dark"] .tm-stat-icon {
  padding: 7px;
  border-radius: 14px;
  background: linear-gradient(145deg, var(--n-raised), var(--n-nav));
  box-shadow: inset 1px 1px 2px var(--tm-relief-top),
    inset -1px -2px 3px var(--tm-relief-edge), 0 3px 5px var(--tm-relief-shadow);
  filter: none;
}
.tm-dashboard.tm-home-page[data-theme="dark"] .tm-stat-icon svg {
  width: clamp(28px, 2.7vw, 42px);
  height: clamp(28px, 2.7vw, 42px);
  filter: drop-shadow(0 1px 1px var(--tm-relief-edge));
}
.tm-dashboard.tm-home-page[data-theme="dark"] .tm-empty {
  border-radius: 15px;
  background: color-mix(in srgb, var(--n-base) 72%, var(--n-surface));
  box-shadow: inset 1px 3px 6px var(--tm-relief-shadow), inset -1px -1px 2px var(--tm-relief-top);
}
.tm-dashboard.tm-home-page[data-theme="dark"] .tm-role {
  background: linear-gradient(145deg, var(--n-raised), var(--n-nav));
  box-shadow: inset 1px 1px 2px var(--tm-relief-top),
    inset -1px -2px 3px var(--tm-relief-edge), 0 3px 6px var(--tm-relief-shadow);
}
.tm-dashboard.tm-home-page[data-theme="silver"] {
  --tm-relief-top: color-mix(in srgb, var(--n-raised) 85%, white);
  --tm-relief-edge: color-mix(in srgb, var(--n-muted) 23%, var(--n-nav));
  --tm-relief-shadow: color-mix(in srgb, var(--n-muted) 27%, transparent);
}
.tm-dashboard.tm-home-page[data-theme="silver"] :is(.tm-stat, .tm-card) {
  border-color: color-mix(in srgb, var(--n-muted) 26%, var(--n-nav));
  box-shadow: inset 1px 2px 2px var(--tm-relief-top),
    inset -1px -2px 3px var(--tm-relief-edge),
    0 3px 0 color-mix(in srgb, var(--n-muted) 20%, var(--n-nav)),
    0 9px 20px var(--tm-relief-shadow);
}
.tm-dashboard.tm-home-page[data-theme="silver"] :is(.tm-stat, .tm-card):hover {
  box-shadow: inset 1px 2px 2px var(--tm-relief-top),
    inset -1px -2px 3px var(--tm-relief-edge), 0 12px 25px var(--tm-relief-shadow);
}
.tm-dashboard.tm-home-page[data-theme="silver"] .tm-stat-icon {
  padding: 7px;
  border-radius: 14px;
  background: linear-gradient(145deg, var(--n-raised), var(--n-nav));
  box-shadow: inset 1px 1px 2px var(--tm-relief-top),
    inset -1px -2px 3px var(--tm-relief-edge), 0 3px 5px var(--tm-relief-shadow);
  filter: none;
}
.tm-dashboard.tm-home-page[data-theme="silver"] .tm-stat-icon svg {
  width: clamp(28px, 2.7vw, 42px);
  height: clamp(28px, 2.7vw, 42px);
  filter: drop-shadow(0 1px 1px var(--tm-relief-edge));
}
.tm-dashboard.tm-home-page[data-theme="silver"] .tm-empty {
  border-radius: 15px;
  background: color-mix(in srgb, var(--n-nav) 55%, var(--n-surface));
  box-shadow: inset 1px 3px 6px var(--tm-relief-shadow), inset -1px -1px 2px var(--tm-relief-top);
}
.tm-dashboard[data-theme="silver"] .tm-edu-dark-detail { display: none; }
.tm-dashboard[data-theme="silver"] .tm-edu-document-rays { display: inline; stroke: var(--n-accent); }
.tm-dashboard[data-theme="dark"] .tm-education-art {
  --edu-deep: color-mix(in srgb, var(--n-base) 65%, var(--n-nav));
  --edu-low: color-mix(in srgb, var(--n-nav) 66%, var(--n-action));
  --edu-mid: color-mix(in srgb, var(--n-action) 50%, var(--n-raised));
  --edu-hi: color-mix(in srgb, var(--n-action) 72%, var(--n-text));
}
.tm-dashboard[data-theme="dark"] .tm-edu-monitor .tm-edu-screen {
  fill: var(--n-action);
}
.tm-dashboard[data-theme="dark"] .tm-edu-checklist-line { fill: var(--n-action); }
.tm-dashboard[data-theme="dark"] .tm-edu-cap .tm-edu-cap-top {
  fill: url(#tm-edu-clay-cap);
}
.tm-education-art {
  --edu-book-light: var(--n-raised);
  --edu-book-edge: color-mix(in srgb, var(--n-muted) 32%, var(--n-raised));
}
.tm-dashboard[data-theme="dark"] .tm-education-art {
  --edu-book-light: var(--n-text);
  --edu-book-edge: color-mix(in srgb, var(--n-action) 55%, var(--n-raised));
}
.tm-education-art svg {
  display: block;
  width: 100%;
  height: 100%;
  max-height: 230px;
}
.tm-education-art .tm-edu-brand-face { color: var(--n-accent); }
.tm-education-art .tm-edu-brand-edge { color: var(--edu-deep); }
.tm-education-art .tm-edu-enter,
.tm-education-art .tm-edu-idle {
  transform-box: fill-box;
  transform-origin: center;
}
.tm-education-art .tm-edu-enter {
  animation: tm-edu-emerge .95s cubic-bezier(.18,.72,.22,1) var(--enter-delay) both;
}
.tm-education-art .tm-edu-document { --enter-delay: .82s; --enter-x: 220px; --enter-y: 91px; --enter-angle: -12deg; }
.tm-education-art .tm-edu-monitor { --enter-delay: 1.1s; --enter-x: 0px; --enter-y: 95px; --enter-angle: 7deg; }
.tm-education-art .tm-edu-cap { --enter-delay: 1.38s; --enter-x: -4px; --enter-y: 101px; --enter-angle: -10deg; }
.tm-education-art .tm-edu-phone { --enter-delay: 1.66s; --enter-x: -170px; --enter-y: 95px; --enter-angle: 10deg; }
.tm-education-art .tm-edu-holder { --enter-delay: 1.94s; --enter-x: 173px; --enter-y: 32px; --enter-angle: -7deg; }
.tm-education-art .tm-edu-pencil-one { --enter-delay: 2.18s; --enter-x: 170px; --enter-y: 40px; --enter-angle: -12deg; }
.tm-education-art .tm-edu-pencil-two { --enter-delay: 2.36s; --enter-x: 160px; --enter-y: 42px; --enter-angle: 12deg; }
.tm-education-art .tm-edu-stack { --enter-delay: 2.55s; --enter-x: -190px; --enter-y: 12px; --enter-angle: 7deg; }
.tm-education-art .tm-edu-idle {
  filter: drop-shadow(1px 3px 2px color-mix(in srgb, var(--n-base) 65%, transparent));
  animation: tm-edu-float 4.8s ease-in-out 3.55s infinite;
}
.tm-edu-cap .tm-edu-idle { animation-duration: 5.8s; }
.tm-edu-document .tm-edu-idle { animation-duration: 5.4s; }
.tm-edu-phone .tm-edu-idle { animation-duration: 4.2s; }
.tm-edu-stack .tm-edu-idle { animation-duration: 6s; }
.tm-edu-pencils .tm-edu-idle { animation-delay: 3.8s; }
.tm-edu-book-leaf, .tm-edu-book-right {
  transform-box: fill-box;
}
.tm-edu-book-leaf {
  transform-origin: right center;
  animation: tm-edu-open .8s cubic-bezier(.24,.65,.24,1) both,
    tm-edu-page-idle 5.8s ease-in-out 3.7s infinite;
}
.tm-edu-book-right {
  transform-origin: left center;
  animation: tm-edu-right-open .8s cubic-bezier(.24,.65,.24,1) both;
}
@keyframes tm-edu-right-open {
  from { transform: perspective(170px) rotateY(-24deg); }
  to { transform: perspective(170px) rotateY(0); }
}
@keyframes tm-edu-page-idle {
  0%, 100% { transform: perspective(170px) rotateY(0); }
  50% { transform: perspective(170px) rotateY(2deg); }
}
.tm-edu-open-book { transform-box: fill-box; transform-origin: center; }
.tm-education-art .tm-edu-open-book {
  animation: tm-edu-book-breathe 5.2s ease-in-out 3.55s infinite;
}
@keyframes tm-edu-emerge {
  0% { opacity: 0; transform: perspective(420px) translate(var(--enter-x), var(--enter-y)) rotateX(18deg) rotateY(var(--enter-angle)) rotate(var(--enter-angle)) scale(.18); }
  16% { opacity: 1; }
  82% { opacity: 1; transform: perspective(420px) translate(0,-1px) rotateX(0) rotateY(0) rotate(0) scale(1.01); }
  100% { opacity: 1; transform: perspective(420px) translate(0,0) rotateX(0) rotateY(0) rotate(0) scale(1); }
}
@keyframes tm-edu-open {
  from { transform: perspective(170px) rotateY(175deg); }
  to { transform: perspective(170px) rotateY(0deg); }
}
@keyframes tm-edu-float {
  0%, 100% { transform: translateY(0) rotate(0); }
  50% { transform: translateY(-2.5px) rotate(.6deg); }
}
@keyframes tm-edu-book-breathe {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-1.5px); }
}
@media (max-width: 560px) {
  .tm-education-art { flex: none; width: 100%; height: 120px; }
}
@media (prefers-reduced-motion: reduce) {
  .tm-education-art *, .tm-education-art *::before, .tm-education-art *::after {
    animation: none !important;
    transition: none !important;
  }
}

`}</style>
      <svg viewBox="0 0 620 210" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="tm-edu-body" x2=".8" y2="1">
            <stop stopColor="var(--edu-hi)"/><stop offset=".5" stopColor="var(--edu-mid)"/><stop offset="1" stopColor="var(--edu-low)"/>
          </linearGradient>
          <linearGradient id="tm-edu-paper" x2=".8" y2="1">
            <stop stopColor="var(--edu-paper)"/><stop offset="1" stopColor="var(--edu-paper-shade)"/>
          </linearGradient>
          <linearGradient id="tm-edu-dark" x2=".7" y2="1">
            <stop stopColor="var(--edu-mid)"/><stop offset="1" stopColor="var(--edu-deep)"/>
          </linearGradient>
          <radialGradient id="tm-edu-shadow">
            <stop stopColor="var(--edu-low)" stopOpacity=".45"/><stop offset="1" stopColor="var(--edu-low)" stopOpacity="0"/>
          </radialGradient>
          <radialGradient id="tm-edu-surface" cx="25%" cy="15%" r="95%">
            <stop stopColor="var(--edu-hi)"/><stop offset=".48" stopColor="var(--edu-mid)"/>
            <stop offset="1" stopColor="var(--edu-low)"/>
          </radialGradient>
          <linearGradient id="tm-edu-clay-screen" x1="0" y1="0" x2=".8" y2="1">
            <stop stopColor="var(--edu-hi)"/><stop offset=".35" stopColor="var(--edu-mid)"/>
            <stop offset="1" stopColor="var(--edu-low)"/>
          </linearGradient>
          <radialGradient id="tm-edu-clay-cap" cx="23%" cy="10%" r="100%">
            <stop stopColor="var(--edu-mid)"/><stop offset=".5" stopColor="var(--edu-low)"/>
            <stop offset="1" stopColor="var(--edu-deep)"/>
          </radialGradient>
          <linearGradient id="tm-edu-bevel" x2=".2" y2="1">
            <stop stopColor="var(--edu-hi)"/><stop offset=".24" stopColor="var(--edu-mid)"/>
            <stop offset=".77" stopColor="var(--edu-low)"/><stop offset="1" stopColor="var(--edu-deep)"/>
          </linearGradient>
          <linearGradient id="tm-book-left-paper" x1="0" y1=".15" x2="1" y2=".7">
            <stop stopColor="var(--edu-book-edge)"/>
            <stop offset=".23" stopColor="var(--edu-book-light)"/>
            <stop offset=".62" stopColor="var(--edu-book-light)"/>
            <stop offset="1" stopColor="var(--edu-book-edge)"/>
          </linearGradient>
          <linearGradient id="tm-book-right-paper" x1="0" y1=".7" x2="1" y2=".1">
            <stop stopColor="var(--edu-book-edge)"/>
            <stop offset=".32" stopColor="var(--edu-book-light)"/>
            <stop offset=".75" stopColor="var(--edu-book-light)"/>
            <stop offset="1" stopColor="var(--edu-book-edge)"/>
          </linearGradient>
          <linearGradient id="tm-book-page-stack" x1="0" y1="0" x2=".15" y2="1">
            <stop stopColor="var(--edu-book-light)"/>
            <stop offset=".38" stopColor="var(--edu-book-edge)"/>
            <stop offset=".52" stopColor="var(--edu-book-light)"/>
            <stop offset="1" stopColor="var(--edu-low)"/>
          </linearGradient>
        </defs>
        <g className="tm-edu-enter tm-edu-document">
          <g className="tm-edu-idle">
            <g className="tm-edu-dark-detail tm-edu-document-rays" fill="none" stroke="var(--edu-accent)" strokeWidth="4" strokeLinecap="round">
              <path d="M18 60 L9 55 M18 69 L6 70 M20 78 L11 85"/>
            </g>
            <g transform="rotate(-9 79 75)">
              <rect x="35" y="28" width="92" height="111" rx="10" fill="var(--edu-low)"/>
              <rect x="33" y="23" width="92" height="112" rx="10" fill="url(#tm-edu-bevel)"/>
              <rect x="37" y="27" width="84" height="103" rx="7" fill="url(#tm-edu-surface)"/>
              <path d="M43 29 H112" stroke="var(--edu-hi)" strokeWidth="2" strokeLinecap="round" opacity=".7"/>
              {[47,57,67].map((x,i) => <circle key={x} cx={x} cy="36" r="2.4" fill={i === 0 ? "var(--edu-accent)" : "var(--edu-paper)"}/>)}
              {[53,70,87,104].map(y => <g key={y}>
                <rect x="44" y={y+2} width="7" height="7" rx="2" fill="var(--edu-low)"/>
                <rect x="44" y={y} width="7" height="7" rx="2" fill="var(--edu-accent)"/>
                <rect x="56" y={y+2} width="54" height="6" rx="3" fill="var(--edu-low)"/>
                <rect className="tm-edu-checklist-line" x="56" y={y} width="54" height="6" rx="3" fill="url(#tm-edu-paper)"/>
              </g>)}
            </g>
          </g>
        </g>
        <g className="tm-edu-enter tm-edu-monitor">
          <g className="tm-edu-idle">
            <ellipse cx="310" cy="160" rx="100" ry="10" fill="url(#tm-edu-shadow)"/>
            <ellipse cx="310" cy="152" rx="40" ry="6" fill="var(--edu-low)"/>
            <path d="M290 125 L286 148 Q309 155 334 148 L326 125Z" fill="url(#tm-edu-bevel)"/>
            <rect x="208" y="16" width="206" height="119" rx="14" fill="var(--edu-low)"/>
            <rect x="207" y="11" width="206" height="119" rx="14" fill="url(#tm-edu-bevel)"/>
            <rect x="213" y="17" width="194" height="106" rx="10" fill="var(--edu-deep)"/>
            <rect className="tm-edu-screen" x="217" y="21" width="186" height="98" rx="7" fill="url(#tm-edu-paper)"/>
            <path d="M224 15 H395" stroke="var(--edu-hi)" strokeWidth="2" strokeLinecap="round" opacity=".7"/>
            <g className="tm-edu-dark-detail" fill="none" strokeLinecap="round">
              <path d="M211 111 V28 Q211 15 225 15 H393" stroke="var(--edu-hi)" strokeWidth="2.5" opacity=".65"/>
              <path d="M220 111 Q223 117 233 117 H395" stroke="var(--edu-low)" strokeWidth="3" opacity=".7"/>
              <path d="M222 31 Q222 25 230 25 H392" stroke="var(--edu-hi)" strokeWidth="2" opacity=".45"/>
              <path d="M224 125 H396" stroke="var(--edu-deep)" strokeWidth="2" opacity=".65"/>
            </g>

          </g>
        </g>
        <g className="tm-edu-enter tm-edu-cap">
          <g className="tm-edu-idle">
            {/* Reuse the same tree mark rendered in the Team Member navbar. */}
            <g className="tm-edu-brand-mark" transform="translate(280 30)">
              <g className="tm-edu-brand-edge" transform="translate(1.5 3) scale(.06316) translate(-185 -95)"><NexusTree embedded/></g>
              <g className="tm-edu-brand-face" transform="scale(.06316) translate(-185 -95)"><NexusTree embedded/></g>
            </g>
            <g className="tm-edu-brand-mark" transform="translate(158 40)">
              <ellipse cx="17" cy="37" rx="18" ry="4" fill="url(#tm-edu-shadow)"/>
              <g className="tm-edu-brand-edge" transform="translate(1 2) scale(.03579) translate(-185 -95)"><NexusTree embedded/></g>
              <g className="tm-edu-brand-face" transform="scale(.03579) translate(-185 -95)"><NexusTree embedded/></g>
            </g>
          </g>
        </g>
        <g className="tm-edu-enter tm-edu-phone">
          <g className="tm-edu-idle">
            <g transform="rotate(10 480 72)">
              <rect x="451" y="22" width="55" height="99" rx="10" fill="var(--edu-low)"/>
              <rect x="449" y="19" width="55" height="99" rx="10" fill="url(#tm-edu-bevel)"/>
              <rect x="453" y="24" width="47" height="85" rx="7" fill="var(--edu-deep)"/>
              <rect x="456" y="28" width="41" height="77" rx="5" fill="url(#tm-edu-paper)"/>
              <path className="tm-edu-dark-detail" d="M452 90 V32 Q452 22 462 22 H488"
                fill="none" stroke="var(--edu-hi)" strokeWidth="2" strokeLinecap="round" opacity=".65"/>
              <circle cx="476.5" cy="68" r="14" fill="var(--edu-low)"/>
              <circle cx="476.5" cy="65" r="14" fill="var(--edu-accent)"/>
              <path d="M473 57 L484 66 473 75Z" fill="var(--edu-paper)" strokeLinejoin="round"/>
              <path d="M471 112 H482" stroke="var(--edu-deep)" strokeWidth="2" strokeLinecap="round"/>
            </g>
          </g>
        </g>
        <g className="tm-edu-enter tm-edu-stack">
          <g className="tm-edu-idle">
            <ellipse cx="500" cy="196" rx="72" ry="8" fill="url(#tm-edu-shadow)"/>
            {[2,1,0].map((i) => <g key={i} transform={`translate(${i === 1 ? 5 : i === 2 ? -3 : 0} ${i * 16})`}>
              <ellipse cx="499" cy="159" rx="63" ry="5" fill="url(#tm-edu-shadow)"/>
              {/* Back cover, rounded spine, page block and front cover. */}
              <path d="M445 142 Q437 142 437 149 L437 154 Q438 161 447 161
                L552 159 Q558 159 562 153 L556 140Z" fill="url(#tm-edu-dark)"/>
              <path d="M448 145 Q443 145 442 149 Q441 155 448 157
                Q491 159 552 155 Q556 154 558 150 L553 143Z" fill="url(#tm-book-page-stack)"/>
              {[0,1,2,3].map(line => <path key={line}
                d={`M448 ${148+line*2.3} Q493 ${150+line*2.3} 554 ${146+line*2.3}`}
                fill="none" stroke="var(--edu-low)" strokeWidth=".7" opacity=".65" strokeLinecap="round"/>)}
              <path d="M445 140 Q437 141 437 149 Q437 157 445 160 L449 157
                Q442 155 443 150 Q443 145 449 144Z" fill="url(#tm-edu-body)"/>
              <path d="M441 141 Q441 138 447 138 L547 135 Q553 135 556 138
                L561 142 Q563 145 557 146 L449 150 Q442 150 441 146Z" fill="url(#tm-edu-bevel)"/>
              <path d="M448 141 Q491 140 549 137 M449 148 Q494 148 557 144"
                fill="none" stroke="var(--edu-hi)" strokeWidth="1.1" opacity=".65" strokeLinecap="round"/>
            </g>)}
          </g>
        </g>
        <g className="tm-edu-enter tm-edu-holder">
          <g className="tm-edu-idle">
            <ellipse cx="130.5" cy="124" rx="22.5" ry="6" fill="var(--edu-low)"/>
          </g>
        </g>
        <g className="tm-edu-enter tm-edu-pencil-one">
          <g className="tm-edu-idle">
            <g transform="rotate(-12 131 128)">
              <path d="M119 146 L114 90 118 81 122 90 128 146Z" fill="var(--edu-accent)"/>
              <path d="M114 90 L118 81 122 90Z" fill="var(--edu-paper-shade)"/>
            </g>
          </g>
        </g>
        <g className="tm-edu-enter tm-edu-pencil-two">
          <g className="tm-edu-idle">
            <g transform="rotate(12 136 128)">
              <path d="M132 146 L137 86 142 77 145 87 141 146Z" fill="url(#tm-edu-body)"/>
              <path d="M137 86 L142 77 145 87Z" fill="var(--edu-accent)"/>
            </g>
          </g>
        </g>
        <g className="tm-edu-enter tm-edu-holder">
          <g className="tm-edu-idle">
            <ellipse cx="130" cy="190" rx="30" ry="6" fill="url(#tm-edu-shadow)"/>
            <path d="M108 124 L113 184 Q130 194 147 184 L153 124Z" fill="url(#tm-edu-body)"/>
            <path d="M114 132 Q115 164 119 182" stroke="var(--edu-hi)" strokeWidth="3" opacity=".45" strokeLinecap="round" fill="none"/>
            <path d="M108 125 Q130 137 153 125" fill="none" stroke="var(--edu-hi)" strokeWidth="4"/>
          </g>
        </g>
        <g className="tm-edu-open-book">
          <ellipse cx="308" cy="199" rx="81" ry="9" fill="url(#tm-edu-shadow)"/>
          <g transform="translate(308 172)">
            <g className="tm-edu-book-right">
              <path d="M0 25 C16 12 43 -1 66 3 Q70 4 71 9 L74 16 Q75 19 70 20 C42 15 19 24 0 32Z"
                fill="url(#tm-edu-dark)"/>
              <path d="M1 21 C18 5 34 -14 50 -18 Q54 -19 57 -15 L69 4 71 13 C47 8 22 19 1 28Z"
                fill="url(#tm-book-page-stack)"/>
              <path d="M3 23 C19 9 39 -10 55 -13 M4 25 C21 12 43 -5 61 -7 M5 28 C24 16 46 3 68 8 M6 30 C25 20 48 10 70 12"
                fill="none" stroke="var(--edu-low)" strokeWidth=".9" opacity=".55" strokeLinecap="round"/>
              <path d="M0 19 C9 6 25 -13 45 -22 Q50 -25 53 -20 C56 -12 61 -6 65 -3 Q68 0 64 2 C44 -1 20 9 0 26Z"
                fill="url(#tm-book-right-paper)"/>
              <path d="M7 16 C17 3 31 -12 46 -19" fill="none" stroke="var(--edu-book-light)"
                strokeWidth="1.5" strokeLinecap="round" opacity=".8"/>
            </g>
            <path d="M-4 23 Q0 19 4 23 L5 30 Q0 35 -5 30Z" fill="url(#tm-edu-dark)"/>
            <path d="M0 20 Q-1 26 0 31" fill="none" stroke="var(--edu-book-edge)" strokeWidth="1.6" strokeLinecap="round"/>
            <g className="tm-edu-book-leaf">
              <path d="M0 25 C-16 12 -43 -1 -66 3 Q-70 4 -71 9 L-74 16 Q-75 19 -70 20 C-42 15 -19 24 0 32Z"
                fill="url(#tm-edu-dark)"/>
              <path d="M-1 21 C-18 5 -34 -14 -50 -18 Q-54 -19 -57 -15 L-69 4 -71 13 C-47 8 -22 19 -1 28Z"
                fill="url(#tm-book-page-stack)"/>
              <path d="M-3 23 C-19 9 -39 -10 -55 -13 M-4 25 C-21 12 -43 -5 -61 -7 M-5 28 C-24 16 -46 3 -68 8 M-6 30 C-25 20 -48 10 -70 12"
                fill="none" stroke="var(--edu-low)" strokeWidth=".9" opacity=".55" strokeLinecap="round"/>
              <path d="M0 19 C-9 6 -25 -13 -45 -22 Q-50 -25 -53 -20 C-56 -12 -61 -6 -65 -3 Q-68 0 -64 2 C-44 -1 -20 9 0 26Z"
                fill="url(#tm-book-left-paper)"/>
              <path d="M-7 16 C-17 3 -31 -12 -46 -19" fill="none" stroke="var(--edu-book-light)"
                strokeWidth="1.5" strokeLinecap="round" opacity=".8"/>
            </g>
          </g>
        </g>
      </svg>
    </div>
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
      <button className="tm-icon-button" onClick={() => navigate("/team-member/notifications")} aria-label="Open notifications" title="Notifications"><Bell size={24}/></button>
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
      {!collapsed && <div className="tm-brand-name"><NexusTree/><span><b>nexus</b></span></div>}
      <button className="tm-icon-button tm-collapse" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}><Menu size={23}/></button>
    </div>
    <nav className="tm-nav" aria-label="Dashboard navigation">{navigation.map(({ label, icon: Icon }) => {
      const path = label === "Home" ? "/team-member/dashboard" : label === "Task" ? "/team-member/task" : label === "Checklist" ? "/team-member/checklist" : label === "Profile" ? "/team-member/profile" : label === "Submission History" ? "/team-member/submissionhistory" : null;
      return <button key={label} disabled={!path} className={label === active ? "tm-active" : ""}
        onClick={path ? () => navigate(path) : undefined} title={collapsed || !path ? label : undefined}
        aria-label={label} aria-current={label === active ? "page" : undefined}>
        <Icon size={24}/>{!collapsed && <span>{label}</span>}
      </button>;
    })}
      <button className="tm-nav-back" onClick={() => navigate("/welcome")} aria-label="Back to welcome page" title="Back to welcome page">
        <ArrowLeft size={24}/>{!collapsed && <span>Back</span>}
      </button>
    </nav>
  </aside>;
}

function dashboardDate(value) {
  if (!value) return "Not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not set" : date.toLocaleDateString(undefined, {
    day: "numeric", month: "short", year: "numeric",
  });
}

function ProjectDescription({ description }) {
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const ref = useRef(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
      if (lineHeight) setOverflow(element.scrollHeight > lineHeight * 2 + 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [description, expanded]);
  return <div className="tm-preview-description">
    <p ref={ref} className={expanded ? "" : "tm-description-clamp"}>{description || "Not available"}</p>
    {overflow && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Show less" : "Read more"}
    </button>}
  </div>;
}

function taskIconFor(title) {
  const name = String(title || "").toLowerCase();
  if (/database|sql|schema|data model/.test(name)) return Database;
  if (/api|code|integration|develop|program/.test(name)) return Code2;
  if (/test|dashboard|monitor|ui|frontend/.test(name)) return Monitor;
  if (/config|deploy|setup|build/.test(name)) return Settings;
  return FileText;
}

function PhaseStatus({ status }) {
  const value = String(status || "").toUpperCase();
  const tone = value === "COMPLETED" ? "completed" : value === "IN_PROGRESS" ? "progress"
    : ["PENDING", "INCOMPLETE", "TODO"].includes(value) ? "pending" : null;
  return tone
    ? <span className={'tm-phase-status tm-phase-' + tone}>{value.replaceAll("_", " ")}</span>
    : <span>{value.replaceAll("_", " ") || "Not available"}</span>;
}

function DashboardCardStyles() {
  return <style>{`
    .tm-home-page .tm-panels { align-items: stretch; grid-template-columns: repeat(2,minmax(0,1fr)); }
    .tm-home-page .tm-panels .tm-project-card { width: 100%; min-width: 0; }
    .tm-home-page .tm-dashboard-task-list { display: grid; gap: 8px; margin-top: 12px; }
    .tm-home-page .tm-dashboard-task { display: grid; grid-template-columns: 44px minmax(0,1fr) minmax(92px,27%);
      align-items: start; gap: 12px; padding: 12px; border: 1px solid var(--tm-border);
      border-radius: 13px; background: color-mix(in srgb,var(--n-raised) 48%,var(--n-surface)); }
    .tm-home-page .tm-dashboard-task-icon { display: grid; place-items: center; width: 44px; height: 44px;
      border-radius: 11px; color: var(--n-text); background: color-mix(in srgb,var(--n-action) 15%,var(--n-surface)); }
    .tm-home-page .tm-dashboard-task h3 { margin: 0 0 3px; font-size: clamp(18px,1.45vw,24px); line-height: 1.2; overflow-wrap: anywhere; }
    .tm-home-page .tm-task-meta { display: flex; align-items: flex-start; flex-direction: column; gap: 5px; }
    .tm-home-page .tm-task-project { font-size: 13px; overflow-wrap: anywhere; margin-bottom: 2px; }
    .tm-home-page .tm-task-badge { border: 1px solid var(--badge-edge); border-radius: 20px; padding: 2px 9px;
      font-size: 12px; font-weight: 700; line-height: 1.5; color: var(--badge-ink); background: var(--badge-bg); white-space: nowrap; }
    .tm-home-page .tm-badge-progress { --badge-bg: #E0C5FA; --badge-ink: #421263; --badge-edge: #D6B5F1; }
    .tm-home-page .tm-badge-todo, .tm-home-page .tm-badge-medium { --badge-bg: #F8DEA0; --badge-ink: #634000; --badge-edge: #E8C46E; }
    .tm-home-page .tm-badge-complete, .tm-home-page .tm-badge-low { --badge-bg: #C7EFBD; --badge-ink: #244B21; --badge-edge: #A5D999; }
    .tm-home-page .tm-badge-high { --badge-bg: #FFD0D5; --badge-ink: #9B1531; --badge-edge: #F4A8B1; }
    .tm-home-page[data-theme="dark"] .tm-badge-progress { --badge-bg: #493058; --badge-ink: #E8C2FF; --badge-edge: #82569A; }
    .tm-home-page[data-theme="dark"] .tm-badge-todo, .tm-home-page[data-theme="dark"] .tm-badge-medium {
      --badge-bg: #483527; --badge-ink: #FFE0A0; --badge-edge: #9E7545; }
    .tm-home-page[data-theme="dark"] .tm-badge-complete, .tm-home-page[data-theme="dark"] .tm-badge-low {
      --badge-bg: #263E32; --badge-ink: #BCECB4; --badge-edge: #54845F; }
    .tm-home-page[data-theme="dark"] .tm-badge-high { --badge-bg: #4D3037; --badge-ink: #FFB9A8; --badge-edge: #965766; }
    .tm-home-page .tm-task-due { display: flex; align-items: center; gap: 8px; align-self: stretch;
      padding-left: 12px; border-left: 1px solid var(--tm-border); font-size: 13px; }
    .tm-home-page .tm-task-due strong { display: block; font-size: clamp(13px,1.1vw,17px); }
    .tm-home-page .tm-project-info { display: grid; gap: 13px; margin-top: 12px; }
    .tm-home-page .tm-project-title { font-size: clamp(20px,1.6vw,26px); line-height: 1.2; overflow-wrap: anywhere; }
    .tm-home-page .tm-project-field { display: grid; gap: 3px; min-width: 0; overflow-wrap: anywhere; }
    .tm-home-page .tm-project-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px 16px; }
    .tm-home-page .tm-field-label { font-size: 12px; color: var(--tm-muted); font-weight: 500; }
    .tm-home-page .tm-preview-description p { line-height: 1.5; overflow-wrap: anywhere; }
    .tm-home-page .tm-description-clamp { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
    .tm-home-page .tm-preview-description button { color: var(--n-action); font-weight: 650; margin-top: 5px; }
    .tm-home-page .tm-phase-table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13px; text-align: left;
      border: 1px solid var(--tm-border); border-radius: 9px; overflow: hidden; }
    .tm-home-page .tm-phase-table th, .tm-home-page .tm-phase-table td { padding: 8px 9px; overflow-wrap: anywhere; }
    .tm-home-page .tm-phase-table th { background: #510A40; color: #fff; font-weight: 650; }
    .tm-home-page[data-theme="dark"] .tm-phase-table th { background: #463652; color: var(--n-text); }
    .tm-home-page .tm-phase-table td { border-top: 1px solid var(--tm-border); }
    .tm-home-page[data-theme="dark"] .tm-phase-table td { color: color-mix(in srgb, var(--n-action) 30%, var(--n-text)); }
    .tm-home-page .tm-phase-status { display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 11px;
      font-weight: 700; line-height: 1.4; white-space: nowrap; border: 1px solid var(--phase-edge); color: var(--phase-ink); background: var(--phase-bg); }
    .tm-home-page .tm-phase-completed { --phase-bg: #C7EFBD; --phase-ink: #244B21; --phase-edge: #A5D999; }
    .tm-home-page .tm-phase-progress { --phase-bg: #F8DEA0; --phase-ink: #634000; --phase-edge: #E8C46E; }
    .tm-home-page .tm-phase-pending { --phase-bg: #FFD0D5; --phase-ink: #9B1531; --phase-edge: #F4A8B1; }
    .tm-home-page[data-theme="dark"] .tm-phase-completed { --phase-bg: #263E32; --phase-ink: #BCECB4; --phase-edge: #54845F; }
    .tm-home-page[data-theme="dark"] .tm-phase-progress { --phase-bg: #483527; --phase-ink: #FFE0A0; --phase-edge: #9E7545; }
    .tm-home-page[data-theme="dark"] .tm-phase-pending { --phase-bg: #4D3037; --phase-ink: #FFB9A8; --phase-edge: #965766; }
    @media (max-width: 850px) { .tm-home-page .tm-panels { grid-template-columns: minmax(0,1fr); } }
    @media (max-width: 480px) {
      .tm-home-page .tm-dashboard-task { grid-template-columns: 36px minmax(0,1fr); }
      .tm-home-page .tm-dashboard-task-icon { width: 36px; height: 36px; }
      .tm-home-page .tm-task-due { grid-column: 2; border-left: 0; padding-left: 0; }
    }
  `}</style>;
}

export default function TeamMemberDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, toggleSidebar] = useTeamMemberSidebar();
  const [theme, cycleTheme] = useTeamMemberTheme();
  const [tasks, setTasks] = useState([]);
  const [taskStats, setTaskStats] = useState({
  totalTasks: 0,
  incompleteTasks: 0,
  completedTasks: 0,
  overdueTasks: 0,
});
const [project, setProject] = useState(null);
const [projectLoading, setProjectLoading] = useState(true);
const [projectError, setProjectError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) return;

    const controller = new AbortController();
    const selectedProjectId = location.state?.selectedProjectId || sessionStorage.getItem("selectedProjectId");
    if (location.state?.selectedProjectId) {
      sessionStorage.setItem("selectedProjectId", String(location.state.selectedProjectId));
    }

    async function loadTasks() {
      try {
        let assignedProject = null;
        if (selectedProjectId) {
          const projectsResponse = await fetch(`${API_URL}/api/student/my-projects`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          });
          const projectsData = await projectsResponse.json();
          if (!projectsResponse.ok) {
            setTasks([]);
            if (projectsResponse.status === 401) navigate("/login", { replace: true });
            return;
          }
          assignedProject = (projectsData.projects || []).find(project =>
            String(project.project_id) === String(selectedProjectId) && project.role === "TEAM_MEMBER"
          );
          if (!assignedProject) {
            setTasks([]);
            navigate("/welcome", { replace: true });
            return;
          }
        }

        const response = await fetch(`${API_URL}/api/team-member/tasks`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const data = await response.json();
      if (response.ok && data.success) {
            const nextTasks = selectedProjectId
              ? (data.tasks || []).filter(task => String(task.project?.projectId) === String(selectedProjectId))
              : (data.tasks || []);
            setTasks(nextTasks);
            setTaskStats(selectedProjectId ? {
              totalTasks: nextTasks.length,
              incompleteTasks: nextTasks.filter(task => task.status !== "COMPLETED").length,
              completedTasks: nextTasks.filter(task => task.status === "COMPLETED").length,
              overdueTasks: nextTasks.filter(task => task.deadline && new Date(task.deadline) < new Date() && task.status !== "COMPLETED").length,
            } : data.stats || {
            totalTasks: 0,
            incompleteTasks: 0,
            completedTasks: 0,
            overdueTasks: 0,
  });
} 
}catch (error) {
        if (!controller.signal.aborted) console.error("Unable to load tasks:", error);
      }
    }

    void loadTasks();
    return () => controller.abort();
  }, [location.state?.selectedProjectId, navigate]);

  useEffect(() => {
  const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token");

  const selectedProjectId = location.state?.selectedProjectId || sessionStorage.getItem("selectedProjectId");
  if (location.state?.selectedProjectId) {
    sessionStorage.setItem("selectedProjectId", String(location.state.selectedProjectId));
  }

  if (!token) {
    setProject(null);
    setProjectError(
      "Please log in again."
    );
    setProjectLoading(false);
    return;
  }

  const controller = new AbortController();

  async function loadProject() {
    try {
      setProjectLoading(true);
      setProjectError("");
      let projectId = selectedProjectId;
      if (!projectId) {
        // The Welcome Page currently lists memberships without passing a selection.
        const membershipsResponse = await fetch(`${API_URL}/api/student/my-projects`, {
          headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
        });
        const memberships = await membershipsResponse.json();
        if (!membershipsResponse.ok) throw new Error(memberships.message || "Unable to load projects.");
        projectId = memberships.projects?.find(item => item.role === "TEAM_MEMBER")?.project_id;
        if (!projectId) throw new Error("No team member project assigned.");
      }

      const response = await fetch(
        `${API_URL}/api/team-member/projects/${projectId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load project details.");
      }

      setProject(data.project);
    } catch (error) {
      if (!controller.signal.aborted) {
        console.error("Unable to load project:", error);
        setProjectError(error.message);
        setProject(null);
      }
    } finally {
      if (!controller.signal.aborted) {
        setProjectLoading(false);
      }
    }
  }

  loadProject();

  return () => controller.abort();
}, [location.state?.selectedProjectId]);


  const displayedProject = project;
  const displayedTasks = [...tasks]
    .sort((first, second) => {
      const firstDeadline = new Date(first.deadline).getTime();
      const secondDeadline = new Date(second.deadline).getTime();
      return (Number.isNaN(firstDeadline) ? Infinity : firstDeadline)
        - (Number.isNaN(secondDeadline) ? Infinity : secondDeadline);
    })
    .slice(0, 3);
  const displayedStats = taskStats;
  const stats = [
  ["Total Tasks", ClipboardList, displayedStats.totalTasks],
  ["Pending Tasks", Clock3, displayedStats.incompleteTasks],
  ["Completed Tasks", CircleCheck, displayedStats.completedTasks],
  ["Overdue Tasks", CircleAlert, displayedStats.overdueTasks],
];

  return (
    <div className={"tm-dashboard tm-home-page" + (collapsed ? " tm-collapsed" : "")} data-theme={theme}>
      <DashboardCardStyles />
      <TeamMemberSidebar active="Home" collapsed={collapsed} onToggle={toggleSidebar}/>
      <main className="tm-main">
        <TeamMemberHeader theme={theme} onToggleTheme={cycleTheme}/>

        <TeamBanner
          projectName={displayedProject?.projectName}
          theme={theme}
        />
       <section className="tm-stats" aria-label="Task summary">
  {stats.map(([label, Icon, count], index) => (
    <div
      className={"tm-stat tm-stat-" + index}
      key={label}
    >
      <span className="tm-stat-icon"><Icon size={36}/></span>

      <div>
        <strong>{count}</strong>
        <span>{label}</span>
      </div>
    </div>
  ))}
</section>

        <div className="tm-panels">
          <section className="tm-card">
            <div className="tm-card-heading">
              <h2><ClipboardList size={22}/> My Tasks</h2>
              <button className="tm-link" type="button" onClick={() => navigate("/team-member/task")}>View All <ArrowRight size={18}/></button>
            </div>
            {displayedTasks.length > 0 ? (
              <div className="tm-dashboard-task-list">
                {displayedTasks.map(task => {
                  const TaskIcon = taskIconFor(task.title);
                  const status = String(task.status || "").toUpperCase();
                  const priority = String(task.priority || "").toUpperCase();
                  const statusClass = status === "COMPLETED" ? "complete" : status === "TODO" ? "todo" : "progress";
                  const priorityClass = priority === "HIGH" ? "high" : priority === "LOW" ? "low" : "medium";
                  return <article className="tm-dashboard-task" key={task.individualTaskId}>
                    <span className="tm-dashboard-task-icon"><TaskIcon size={26}/></span>
                    <div>
                      <h3>{task.title}</h3>
                      <div className="tm-task-meta">
                        <span className="tm-task-project">{task.project?.projectName || displayedProject?.projectName || "Project not set"}</span>
                        <span className={'tm-task-badge tm-badge-' + statusClass}>{status === "TODO" ? "TO DO" : status.replaceAll("_", " ") || "Unknown status"}</span>
                        <span className={'tm-task-badge tm-badge-' + priorityClass}>Priority: {priority || "Not set"}</span>
                      </div>
                    </div>
                    <div className="tm-task-due"><CalendarDays size={20}/><span>Due<strong>{dashboardDate(task.deadline)}</strong></span></div>
                  </article>;
                })}
              </div>
            ) : (
              <div className="tm-empty"><ClipboardList size={30}/><p>No tasks assigned yet.</p></div>
            )}
          </section>
          <section className="tm-card tm-project-card">
            <div className="tm-card-heading">
              <h2><FolderOpen size={22}/> Project Details</h2>
            </div>
           {projectLoading ? (
  <div className="tm-empty">
    <FolderOpen size={30} />
    <p>Loading project details...</p>
  </div>
 ) : projectError ? (
  <div className="tm-empty">
    <CircleAlert size={30} />
    <p>{projectError}</p>
  </div>
) : displayedProject ? (
  <div className="tm-project-info">
    <div className="tm-project-field">
      <span className="tm-field-label">Project Name</span>
      <strong className="tm-project-title">{displayedProject.projectName || "Not set"}</strong>
    </div>
    <div className="tm-project-grid">
      <div className="tm-project-field"><span className="tm-field-label">Project ID</span><strong>{displayedProject.projectId || "Not set"}</strong></div>
      <div className="tm-project-field"><span className="tm-field-label">Team Lead</span><strong>{displayedProject.teamLeadName || "Not assigned"}</strong></div>
      <div className="tm-project-field"><span className="tm-field-label">Tech Lead</span><strong>{displayedProject.techLeadName || "Not assigned"}</strong></div>
      <div className="tm-project-field"><span className="tm-field-label">Project Deadline</span><strong>{dashboardDate(displayedProject.deadline)}</strong></div>
    </div>
    <div className="tm-project-field"><span className="tm-field-label">Description</span><ProjectDescription key={displayedProject.projectId} description={displayedProject.description}/></div>
    <div className="tm-project-field">
      <strong>Project Phases</strong>
      {displayedProject.phases?.length ? (
        <table className="tm-phase-table">
          <thead><tr><th>Phase ID</th><th>Phase Name</th><th>Deadline</th><th>Status</th></tr></thead>
          <tbody>{displayedProject.phases.map(phase => (
            <tr key={phase.phaseId}><td>{phase.phaseId}</td><td>{phase.phaseName}</td><td>{dashboardDate(phase.deadline)}</td><td><PhaseStatus status={phase.status}/></td></tr>
          ))}</tbody>
        </table>
      ) : <p>No phases available.</p>}
    </div>
  </div>
) : (
  <div className="tm-empty">
    <FolderOpen size={30} />
    <p>Project details will appear here.</p>
  </div>
)}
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
        <Tasks theme={theme} onOpenChecklist={() => navigate("/team-member/checklist")}/>
      </main>
    </div>
  );
}
