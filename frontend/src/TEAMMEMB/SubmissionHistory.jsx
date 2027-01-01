import { TeamMemberHeader, TeamMemberSidebar, useTeamMemberSidebar, useTeamMemberTheme } from "./Home.jsx";
import { useEffect, useRef, useState } from "react";
import { CalendarDays, ClipboardList, Eye, FileText, Settings, X } from "lucide-react";
import { API_URL } from "../api.js";
import "./SubmissionHistory.css";

function HistoryArtwork() {
  return (
    <>
      <style>{`
        .submission-history-page .sh-clay-art {
          --hc-bg: #100E18; --hc-secondary: #211B30; --hc-plum: #211B30;
          --hc-purple: #51475C; --hc-lavender: #D2B7FF; --hc-accent: #FF947D;
          --hc-soft: #D3C9DB; --hc-paper: #F3EDF9; --hc-muted: #B4AABF; --hc-accent-edge: #A44232;
          position: relative; display: block; width: clamp(220px, 27vw, 360px);
          max-width: 52%; height: auto; flex: 0 0 auto; pointer-events: none;
          animation: sh-art-drift 8s ease-in-out infinite;
        }
        .tm-dashboard[data-theme="silver"] .submission-history-page .sh-clay-art {
          --hc-bg: #DDE3E8; --hc-secondary: #DDE3E8; --hc-plum: #3A0F34;
          --hc-purple: #62465F; --hc-lavender: #DED0DF; --hc-accent: #EAAA00;
          --hc-soft: #EAAA00; --hc-paper: #FFFFFF; --hc-muted: #62465F; --hc-accent-edge: #755000;
        }
        .submission-history-page .sh-hero { gap: 12px; justify-content: space-between; min-height: 205px; }
        .submission-history-page .sh-clay-art .sh-float-a { animation: sh-object-a 6.2s ease-in-out infinite; }
        .submission-history-page .sh-clay-art .sh-float-b { animation: sh-object-b 7.1s ease-in-out infinite; }
        .submission-history-page .sh-clay-art .sh-float-c { animation: sh-object-c 6.7s ease-in-out infinite; }
        .submission-history-page .sh-clay-art .sh-float-d { animation: sh-object-d 8s ease-in-out infinite; }
        .submission-history-page .sh-clay-art .sh-float-e { animation: sh-object-e 7.4s ease-in-out infinite; }
        .submission-history-page .sh-clay-art .sh-float-f { animation: sh-object-f 6.5s ease-in-out infinite; }
        .submission-history-page .sh-clay-art [class*="sh-float-"] { transform-box: fill-box; transform-origin: center; }
        @keyframes sh-art-drift { 0%,100% { translate: 0 0; } 50% { translate: 0 -3px; } }
        @keyframes sh-object-a { 0%,100% { translate: 0 0; } 50% { translate: -2px -4px; } }
        @keyframes sh-object-b { 0%,100% { translate: 0 0; } 50% { translate: 2px -3px; } }
        @keyframes sh-object-c { 0%,100% { translate: 0 0; } 50% { translate: 1px 3px; } }
        @keyframes sh-object-d { 0%,100% { translate: 0 0; } 50% { translate: -2px 3px; } }
        @keyframes sh-object-e { 0%,100% { translate: 0 0; } 50% { translate: 3px 1px; } }
        @keyframes sh-object-f { 0%,100% { translate: 0 0; } 50% { translate: -1px -2px; } }
        @media (prefers-reduced-motion: reduce) {
          .submission-history-page .sh-clay-art, .submission-history-page .sh-clay-art [class*="sh-float-"] { animation: none; }
        }
        @media (max-width: 700px) {
          .submission-history-page .sh-hero { min-height: 175px; }
          .submission-history-page .sh-clay-art { width: 42%; max-width: 230px; min-width: 0; }
          .submission-history-page .sh-hero .sh-heading { width: auto; flex: 1; min-width: 0; }
        }
        @media (max-width: 480px) {
          .submission-history-page .sh-hero { flex-direction: column; align-items: flex-start; gap: 8px; }
          .submission-history-page .sh-hero .sh-heading { flex: none; }
          .submission-history-page .sh-clay-art { width: min(100%, 230px); max-width: 100%; align-self: center; }
        }
      `}</style>
      <svg className="sh-clay-art" viewBox="0 0 260 200" aria-hidden="true">
        <defs>
          <radialGradient id="hc-back">
            <stop stopColor="var(--hc-secondary)"/><stop offset="1" stopColor="var(--hc-bg)" stopOpacity="0"/>
          </radialGradient>
          <radialGradient id="hc-clay" cx="25%" cy="15%" r="95%">
            <stop stopColor="var(--hc-lavender)"/><stop offset=".5" stopColor="var(--hc-purple)"/>
            <stop offset="1" stopColor="var(--hc-plum)"/>
          </radialGradient>
          <linearGradient id="hc-edge" x1="0" y1="0" x2=".8" y2="1">
            <stop stopColor="var(--hc-purple)"/><stop offset="1" stopColor="var(--hc-plum)"/>
          </linearGradient>
          <linearGradient id="hc-paper" x1="0" y1="0" x2=".7" y2="1">
            <stop stopColor="var(--hc-paper)"/><stop offset=".6" stopColor="var(--hc-paper)"/>
            <stop offset="1" stopColor="var(--hc-muted)"/>
          </linearGradient>
          <linearGradient id="hc-accent" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="var(--hc-soft)"/><stop offset=".65" stopColor="var(--hc-accent)"/>
            <stop offset="1" stopColor="var(--hc-accent-edge)"/>
          </linearGradient>
          <radialGradient id="hc-shadow">
            <stop stopColor="var(--hc-plum)" stopOpacity=".42"/><stop offset="1" stopColor="var(--hc-plum)" stopOpacity="0"/>
          </radialGradient>
        </defs>
        <ellipse cx="130" cy="98" rx="129" ry="97" fill="url(#hc-back)"/>
        <ellipse cx="130" cy="179" rx="119" ry="17" fill="url(#hc-shadow)" opacity=".55"/>
        {/* Small clay beads and raised status tiles. */}
        {[[15,58,3],[11,83,2],[20,120,3.5],[58,23,2.2],[145,18,2.5],[195,51,2],[208,110,3],[200,163,2.5],[17,151,2]].map(([x,y,r],i) =>
          <g key={x+"-"+y}>
            <ellipse cx={x+1} cy={y+r} rx={r*1.5} ry={r*.65} fill="url(#hc-shadow)"/>
            <circle cx={x} cy={y} r={r} fill={i%3===0 ? "url(#hc-accent)" : "url(#hc-clay)"}/>
          </g>)}
        <g className="sh-float-a" transform="translate(40 36) rotate(-12)">
          <rect x="-10" y="-8" width="22" height="23" rx="4" fill="url(#hc-edge)"/>
          <rect x="-10" y="-11" width="22" height="23" rx="4" fill="url(#hc-paper)"/>
          {[0,1,2,3].map(i => <rect key={i} x={-6+(i%2)*9} y={-7+Math.floor(i/2)*9}
            width="6" height="6" rx="1.5" fill={i===3 ? "url(#hc-accent)" : "url(#hc-clay)"}/>)}
        </g>
        <g className="sh-float-c" transform="translate(163 28) rotate(9)">
          <rect x="-14" y="-6" width="29" height="17" rx="4" fill="url(#hc-edge)"/>
          <rect x="-14" y="-9" width="29" height="17" rx="4" fill="url(#hc-paper)"/>
          <path d="M-9 -4 H9 M-9 0 H6" stroke="var(--hc-purple)" strokeWidth="2" strokeLinecap="round"/>
          <path d="M-9 4 H2" stroke="var(--hc-accent)" strokeWidth="2" strokeLinecap="round"/>
        </g>
        {/* Hourglass frame, glass, sand and highlights. */}
        <g className="sh-float-b" transform="translate(37 91) rotate(-7)">
          <ellipse cy="29" rx="18" ry="5" fill="url(#hc-shadow)"/>
          <path d="M-13 -21 V21 M13 -21 V21" stroke="url(#hc-edge)" strokeWidth="3" strokeLinecap="round"/>
          <path d="M-10 -19 Q-12 -10 -4 -3 Q0 0 -4 3 Q-12 10 -10 19 H10 Q12 10 4 3 Q0 0 4 -3 Q12 -10 10 -19Z"
            fill="url(#hc-paper)" stroke="var(--hc-purple)" strokeWidth="1.4"/>
          <path d="M-8 -11 Q0 -8 8 -11 Q6 -5 0 -1 Q-6 -5 -8 -11Z M-8 17 Q0 7 8 17Z"
            fill="url(#hc-accent)"/>
          <path d="M0 -1 V8" stroke="var(--hc-accent)" strokeWidth="1.1" strokeLinecap="round"/>
          <path d="M-7 -16 Q-9 -9 -4 -5 M5 7 Q9 12 8 15" fill="none" stroke="var(--hc-paper)" strokeWidth="1.5" strokeLinecap="round"/>
          {[-23,18].map(y => <g key={y}>
            <rect x="-16" y={y+2} width="32" height="6" rx="3" fill="url(#hc-edge)"/>
            <rect x="-16" y={y} width="32" height="5" rx="2.5" fill="url(#hc-clay)"/>
          </g>)}
        </g>
        {/* Calendar body and inset page. */}
        <g className="sh-float-d" transform="translate(111 65) rotate(-5)">
          <ellipse cy="45" rx="45" ry="6" fill="url(#hc-shadow)"/>
          <rect x="-39" y="-36" width="78" height="79" rx="10" fill="url(#hc-edge)"/>
          <rect x="-39" y="-40" width="78" height="79" rx="10" fill="url(#hc-clay)"/>
          <path d="M-31 -37 H29" stroke="var(--hc-lavender)" strokeWidth="1.5" strokeLinecap="round" opacity=".7"/>
          <rect x="-33" y="-23" width="66" height="56" rx="6" fill="url(#hc-edge)"/>
          <rect x="-33" y="-25" width="66" height="56" rx="6" fill="url(#hc-paper)"/>
          {[-27,-9,9,27].map(x => <g key={x}>
            <ellipse cx={x} cy="-32" rx="4" ry="2.8" fill="var(--hc-plum)"/>
            <path d={`M${x} -31 v-12 q0 -5 3.5 -5 q3.5 0 3.5 5 v10`} fill="none"
              stroke="url(#hc-clay)" strokeWidth="4.3" strokeLinecap="round"/>
            <path d={`M${x+1} -42 q0 -4 2 -4`} fill="none" stroke="var(--hc-lavender)" strokeWidth="1.2" strokeLinecap="round"/>
          </g>)}
          {[0,1,2].map(row => [0,1,2,3].map(col => <g key={row+"-"+col}>
            <rect x={-27+col*14} y={-18+row*15} width="10" height="11" rx="2.4" fill="url(#hc-edge)" opacity=".7"/>
            <rect x={-27+col*14} y={-19+row*15} width="10" height="10" rx="2.4"
              fill={row===1 && col===2 || row===2 && col===0 ? "url(#hc-accent)" : "url(#hc-clay)"}/>
          </g>))}
        </g>
        {/* Folder, with a tab and sheets behind the front cover. */}
        <g className="sh-float-e" transform="translate(216 38) rotate(7)">
          <ellipse cy="18" rx="26" ry="4" fill="url(#hc-shadow)"/>
          <path d="M-25 -9 Q-25 -13 -21 -13 H-8 L-3 -8 H21 Q25 -8 25 -4 V14 H-25Z" fill="url(#hc-edge)"/>
          <path d="M-23 -8 H18 L22 10 H-23Z" fill="url(#hc-paper)"/>
          <path d="M-20 -10 H15 L19 8 H-20Z" fill="url(#hc-paper)"/>
          <path d="M-25 -1 Q-25 -4 -21 -4 H22 Q25 -4 24 0 L20 14 Q19 17 15 17 H-22Z" fill="url(#hc-clay)"/>
          <path d="M-21 -1 H20" stroke="var(--hc-lavender)" strokeWidth="1.2" strokeLinecap="round"/>
        </g>
        {/* Layered submission documents at the right. */}
        <g className="sh-float-c" transform="translate(211 87) rotate(10)">
          <ellipse cy="25" rx="20" ry="5" fill="url(#hc-shadow)"/>
          <rect x="-16" y="-20" width="34" height="42" rx="4" fill="url(#hc-edge)"/>
          <rect x="-18" y="-22" width="33" height="41" rx="4" fill="url(#hc-clay)"/>
          <rect x="-20" y="-24" width="32" height="40" rx="4" fill="url(#hc-paper)"/>
          <path d="M-14 -16 H6 M-14 -10 H5 M-14 -4 H1 M-14 2 H-2" stroke="var(--hc-purple)" strokeWidth="2" strokeLinecap="round"/>
          <circle cx="5" cy="10" r="6" fill="url(#hc-accent)"/>
          <path d="M2 10 l2 2 4 -5" fill="none" stroke="var(--hc-plum)" strokeWidth="1.4" strokeLinecap="round"/>
        </g>
        {/* Card box, with three cards behind its front lip. */}
        <g className="sh-float-f" transform="translate(227 122)">
          <ellipse cy="20" rx="25" ry="5" fill="url(#hc-shadow)"/>
          <path d="M-23 -8 L-15 -15 H20 Q23 -15 23 -11 V11 L15 17 H-23Z" fill="url(#hc-edge)"/>
          <path d="M-21 -8 L-14 -13 H20 L13 -6Z" fill="var(--hc-plum)"/>
          {[0,1,2].map(i => <g key={i} transform={`translate(${-9+i*6} ${-5-i*2})`}>
            <rect x="-7" y="-15" width="14" height="23" rx="2.5" fill="url(#hc-edge)"/>
            <rect x="-7" y="-17" width="14" height="22" rx="2.5" fill="url(#hc-paper)"/>
            <path d="M-4 -12 H4 M-4 -8 H2" stroke={i===1 ? "var(--hc-accent)" : "var(--hc-purple)"} strokeWidth="1.4" strokeLinecap="round"/>
          </g>)}
          <path d="M13 -6 L23 -12 V11 L15 17Z" fill="url(#hc-edge)"/>
          <path d="M-23 -8 H14 Q17 -8 17 -4 V14 Q17 17 13 17 H-20 Q-23 17 -23 13Z" fill="url(#hc-clay)"/>
          <path d="M-20 -5 H13" stroke="var(--hc-lavender)" strokeWidth="1.4" strokeLinecap="round"/>
          <rect x="-10" y="2" width="15" height="5" rx="2" fill="url(#hc-accent)"/>
        </g>
        {/* Clock with raised bezel and hour marks. */}
        <g className="sh-float-a" transform="translate(163 101)">
          <ellipse cy="15" rx="17" ry="4" fill="url(#hc-shadow)"/>
          <path d="M-10 11 l-4 6 M10 11 l4 6 M-8 -11 l-4 -5 M8 -11 l4 -5" stroke="url(#hc-edge)" strokeWidth="3" strokeLinecap="round"/>
          <g fill="url(#hc-clay)">
            <path d="M-16 -12 Q-16 -20 -8 -20 Q-4 -20 -3 -15Z"/>
            <path d="M3 -15 Q4 -20 8 -20 Q16 -20 16 -12Z"/>
          </g>
          <path d="M-3 -16 H3" stroke="var(--hc-accent)" strokeWidth="2.5" strokeLinecap="round"/>
          <circle cy="2.5" r="15" fill="url(#hc-edge)"/>
          <circle r="15" fill="url(#hc-clay)"/>
          <circle r="11.5" fill="url(#hc-edge)"/>
          <circle r="10.3" fill="url(#hc-paper)"/>
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 -8.5 V-6.8" transform={`rotate(${i*30})`}
            stroke="var(--hc-purple)" strokeWidth={i%3===0 ? 1.3 : .7} strokeLinecap="round"/>)}
          <path d="M0 -5 V0 L5 3" fill="none" stroke="var(--hc-plum)" strokeWidth="2" strokeLinecap="round"/>
          <circle r="2" fill="url(#hc-accent)"/>
          <path d="M-11 -5 Q-8 -12 -2 -13" fill="none" stroke="var(--hc-lavender)" strokeWidth="1.2" strokeLinecap="round"/>
        </g>
        {/* Three individually covered books, with inset pages and spine details. */}
        <g className="sh-float-e" transform="translate(54 150) rotate(-6)">
          <ellipse cy="24" rx="38" ry="6" fill="url(#hc-shadow)"/>
          {[{y:7,x:0,h:13},{y:-5,x:3,h:12},{y:-17,x:-2,h:12}].map(({y,x,h},i) =>
            <g key={i} transform={`translate(${x} ${y})`}>
              <rect x="-32" y="2" width="64" height={h} rx="4" fill="url(#hc-edge)"/>
              <rect x="-31" y="1" width="62" height={h-2} rx="3" fill="url(#hc-paper)"/>
              <path d={`M-23 5 H26 M-23 8 H26`} stroke="var(--hc-muted)" strokeWidth=".8" strokeLinecap="round"/>
              <rect x="-33" y="0" width="10" height={h} rx="3" fill="url(#hc-clay)"/>
              <path d={`M-30 3 V${h-3}`} stroke={i===1 ? "var(--hc-accent)" : "var(--hc-lavender)"} strokeWidth="1.3"/>
              <rect x="-33" y="-2" width="66" height="4" rx="2" fill={i===1 ? "url(#hc-accent)" : "url(#hc-clay)"}/>
              <rect x="-33" y={h-1} width="66" height="3" rx="1.5" fill="url(#hc-edge)"/>
              <path d="M-33 -2 L-23 -8 H31 Q34 -8 33 -5 L33 0 H-33Z" fill="url(#hc-clay)"/>
              <path d="M-25 -5 H25" stroke="var(--hc-lavender)" strokeWidth=".9" strokeLinecap="round" opacity=".7"/>
            </g>)}
        </g>
        {/* Foreground clipboard with its own clip and checked rows. */}
        <g className="sh-float-b" transform="translate(164 145) rotate(15)">
          <ellipse cy="26" rx="24" ry="5" fill="url(#hc-shadow)"/>
          <rect x="-19" y="-24" width="38" height="49" rx="5" fill="url(#hc-edge)"/>
          <rect x="-19" y="-26" width="38" height="48" rx="5" fill="url(#hc-clay)"/>
          <rect x="-15.5" y="-21" width="31" height="39" rx="3" fill="url(#hc-paper)"/>
          <rect x="-9" y="-28" width="18" height="7" rx="3" fill="url(#hc-edge)"/>
          <rect x="-7" y="-29" width="14" height="5" rx="2.5" fill="url(#hc-accent)"/>
          {[-14,-3,8].map(y => <g key={y}>
            <rect x="-12" y={y} width="7" height="7" rx="1.5" fill="url(#hc-clay)"/>
            <path d={`M-10.5 ${y+3.5} l1.5 1.5 3 -3.5`} fill="none" stroke="var(--hc-paper)" strokeWidth="1.3" strokeLinecap="round"/>
            <path d={`M-1 ${y+2} H11 M-1 ${y+5} H7`} stroke="var(--hc-purple)" strokeWidth="1.4" strokeLinecap="round"/>
          </g>)}
        </g>
        {/* Pen resting on the top book. */}
        <g className="sh-float-f" transform="translate(53 126) rotate(70)">
          <ellipse cy="1" rx="4" ry="17" fill="url(#hc-shadow)"/>
          <ellipse cy="17" rx="4" ry="2" fill="url(#hc-shadow)"/>
          <path d="M-3 -15 Q0 -18 3 -15 V11 L0 17 -3 11Z" fill="url(#hc-accent)"/>
          <rect x="-3.5" y="-16" width="7" height="9" rx="3" fill="url(#hc-edge)"/>
          <path d="M-3 11 L0 17 3 11Z" fill="url(#hc-paper)"/>
          <path d="M-1 15 L0 17 1 15Z" fill="var(--hc-plum)"/>
          <path d="M-1.5 -5 V8" stroke="var(--hc-soft)" strokeWidth=".9" strokeLinecap="round"/>
        </g>
        {/* Second pen rests on the surface. */}
        <g className="sh-float-d" transform="translate(107 182) rotate(70)">
          <ellipse cy="17" rx="4" ry="2" fill="url(#hc-shadow)"/>
          <path d="M-2.7 -14 Q0 -17 2.7 -14 V10 L0 16 -2.7 10Z" fill="url(#hc-clay)"/>
          <rect x="-3.2" y="-15" width="6.4" height="8" rx="2.5" fill="url(#hc-edge)"/>
          <path d="M-2.7 -7 H2.7 M-1.5 -12 V-8" stroke="var(--hc-accent)" strokeWidth="1.1" strokeLinecap="round"/>
          <path d="M-2.7 10 L0 16 2.7 10Z" fill="url(#hc-paper)"/>
          <path d="M-1 14 L0 16 1 14Z" fill="var(--hc-plum)"/>
        </g>
        {/* Eraser and USB drive resting on the surface. */}
        <g className="sh-float-a" transform="translate(211 169) rotate(-12)">
          <ellipse cy="7" rx="15" ry="4" fill="url(#hc-shadow)"/>
          <rect x="-12" y="-4" width="24" height="11" rx="3" fill="url(#hc-edge)"/>
          <rect x="-12" y="-6" width="24" height="10" rx="3" fill="url(#hc-paper)"/>
          <path d="M1 -6 H9 Q12 -6 12 -3 V1 Q12 4 9 4 H1Z" fill="url(#hc-accent)"/>
          <path d="M-9 -3 H-2" stroke="var(--hc-muted)" strokeWidth="1" strokeLinecap="round"/>
        </g>
        <g className="sh-float-c" transform="translate(239 150) rotate(30)">
          <ellipse cy="15" rx="8" ry="3" fill="url(#hc-shadow)"/>
          <rect x="-4" y="-15" width="8" height="10" rx="1.5" fill="url(#hc-paper)"/>
          <path d="M-2 -12 H0 M1 -12 H3" stroke="var(--hc-plum)" strokeWidth="2"/>
          <rect x="-6" y="-7" width="12" height="21" rx="4" fill="url(#hc-edge)"/>
          <rect x="-6" y="-9" width="12" height="20" rx="4" fill="url(#hc-clay)"/>
          <path d="M-3 -5 V6" stroke="var(--hc-lavender)" strokeWidth="1.2" strokeLinecap="round"/>
        </g>
      </svg>
    </>
  );
}

function referenceLinkFromDescription(description = "") {
  return description.match(/Reference link:\s*(https?:\/\/[^\s]+)/i)?.[1] || "";
}

function linkFromShortcut(file) {
  if (!file?.fileName?.toLowerCase().endsWith(".url") || !file.fileUrl) return "";
  try {
    const comma = file.fileUrl.indexOf(",");
    if (comma < 0) return "";
    const metadata = file.fileUrl.slice(0, comma);
    const data = file.fileUrl.slice(comma + 1);
    const content = metadata.includes(";base64") ? atob(data) : decodeURIComponent(data);
    return content.match(/^URL=(https?:\/\/[^\r\n]+)/im)?.[1] || "";
  } catch {
    return "";
  }
}

function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function token() {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
}

export function TeamMemberPageLayout({ active, children }) {
  const [collapsed, toggleSidebar] = useTeamMemberSidebar();
  const [theme, cycleTheme] = useTeamMemberTheme();
  return (
    <div className={"tm-dashboard" + (collapsed ? " tm-collapsed" : "")} data-theme={theme}>
      <TeamMemberSidebar active={active} collapsed={collapsed} onToggle={toggleSidebar}/>
      <main className="tm-main">
        <TeamMemberHeader theme={theme} onToggleTheme={cycleTheme}/>
        {children}
      </main>
    </div>
  );
}

export default function SubmissionHistory() {
  const [tasks, setTasks] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef(null);
  const triggerRef = useRef(null);
  const selected = tasks.find(task => task.individualTaskId === selectedId);
  const close = () => { setSelectedId(null); setFile(null); setNote(""); setEditing(false); setError(""); };

  async function refresh() {
    const auth = token();
    if (!auth) { setError("Sign in to view submissions."); setLoading(false); return; }
    try {
      const response = await fetch(API_URL + "/api/team-member/submission-history", {
        headers: { Authorization: "Bearer " + auth }
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Unable to load submissions.");
      setTasks(Array.isArray(data.tasks) ? data.tasks : []);
      setError("");
    } catch (err) { setError(err.message || "Unable to load submissions."); }
    finally { setLoading(false); }
  }

  async function loadTaskHistory(taskId) {
    const auth = token();
    if (!auth) { setError("Sign in to view submissions."); return; }
    try {
      const response = await fetch(API_URL + "/api/team-member/tasks/" + taskId + "/submission-history", {
        headers: { Authorization: "Bearer " + auth }
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Unable to load task history.");
      setTasks(current => current.map(task => task.individualTaskId === taskId
        ? { ...task, submissions: data.submissions } : task));
      setError("");
    } catch (err) { setError(err.message || "Unable to load task history."); }
  }

  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (selectedId === null) return;
    closeRef.current?.focus();
    const onKey = event => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); triggerRef.current?.focus(); };
  }, [selectedId]);

  async function submitFile() {
    if (!file || !selected) { setError("Choose a file to resubmit."); return; }
    if (file.size > 3 * 1024 * 1024) { setError("File must be 3 MB or smaller."); return; }
    setSaving(true);
    try {
      const fileData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const response = await fetch(API_URL + "/api/team-member/tasks/" + selected.individualTaskId + "/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token() },
        body: JSON.stringify({ fileName: file.name, fileType: file.type, fileData, description: note })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Unable to resubmit.");
      setFile(null); setNote(""); setEditing(false);
      await refresh();
    } catch (err) { setError(err.message || "Unable to resubmit."); }
    finally { setSaving(false); }
  }

  return <TeamMemberPageLayout active="Submission History"><section className="submission-history-page">
    <div className="sh-hero">
      <div className="sh-heading"><h1>Submission History</h1><p>Track your previous task submissions.</p><span className="sh-underline"/></div>
      <HistoryArtwork/>
    </div>
    <div className="sh-section-heading"><h2>My Submissions</h2><span><FileText size={19}/>{tasks.reduce((n, t) => n + t.submissions.length, 0)} Submissions</span></div>
    {error && !selected && <p role="alert">{error} <button className="sh-view" onClick={refresh}>Retry</button></p>}
    <div className="sh-table-wrap">
      <table className="sh-table">
        <thead><tr>
          <th><ClipboardList size={20}/>Task Name</th>
          <th><CalendarDays size={20}/>Submission Date</th>
          <th><Settings size={19}/>Action</th>
        </tr></thead>
        <tbody>{tasks.map(task => <tr key={task.individualTaskId}>
          <td>{task.title}</td><td>{dateLabel(task.submissions[0]?.submittedAt)}</td>
          <td><button type="button" className="sh-view" onClick={event => {
            triggerRef.current = event.currentTarget; setSelectedId(task.individualTaskId); setError("");
            void loadTaskHistory(task.individualTaskId);
          }}><Eye size={17}/>View</button></td>
        </tr>)}</tbody>
      </table>
      {!tasks.length && <p className="sh-empty">{loading ? "Loading submissions…" : "No submissions yet."}</p>}
    </div>
    {selected && <div className="sh-overlay" onClick={close}>
      <div className="sh-dialog" role="dialog" aria-modal="true" aria-labelledby="sh-dialog-title" onClick={event => event.stopPropagation()}>
        <button type="button" ref={closeRef} className="sh-close" aria-label="Close submission" onClick={close}><X size={20}/></button>
        <h2 id="sh-dialog-title">Submission details</h2>
        <p><strong>Project name</strong> · {selected.projectName}</p>
        <p><strong>Task name</strong> · {selected.title}</p>
        <div className="sh-dialog-actions">
          <button className="sh-view" type="button" onClick={() => void loadTaskHistory(selected.individualTaskId)}>Refresh remarks</button>
          <button className="sh-view" type="button" onClick={() => { setEditing(!editing); setError(""); }}>Resubmit</button>
        </div>
        {editing && <div className="sh-upload">
          <label>Updated file (up to 3 MB)<input type="file" onChange={event => setFile(event.target.files?.[0] || null)}/></label>
          <label>Changes made<textarea value={note} onChange={event => setNote(event.target.value)} maxLength={2000}/></label>
          <button type="button" className="sh-view" disabled={saving} onClick={submitFile}>{saving ? "Saving…" : "Submit new version"}</button>
        </div>}
        {error && <p role="alert">{error}</p>}
        <h3>Submission history</h3>
        {selected.submissions.map((submission, index) => {
          const submittedLink = referenceLinkFromDescription(submission.description);
          const changes = (submission.description || "").replace(/\s*Reference link:\s*https?:\/\/[^\s]+/i, "").trim();
          return <article className="sh-version" key={submission.submissionId}>
            <h4>Version {selected.submissions.length - index} · {dateLabel(submission.submittedAt)}</h4>
            <p><strong>Status</strong> · {submission.status.replaceAll("_", " ")}</p>
            {changes && <p><strong>Changes made</strong> · {changes}</p>}
            {submittedLink && <p><strong>Link</strong> · <a href={submittedLink} target="_blank" rel="noreferrer">{submittedLink}</a></p>}
            {submission.files.map(item => {
              const shortcutLink = linkFromShortcut(item);
              const openTarget = shortcutLink || item.fileUrl;
              return <p key={item.fileId}><strong>{shortcutLink ? "Link" : "File"}</strong> · {openTarget
                ? <a href={openTarget} target="_blank" rel="noreferrer">{shortcutLink || item.fileName}</a>
                : item.fileName}</p>;
            })}
            <strong>Reviewer remarks</strong>
            {submission.reviews.length ? submission.reviews.map(review => <p className="sh-remark" key={review.reviewId}>
              {review.reviewerUser?.name || review.reviewerPL?.name || review.reviewerRole} · {dateLabel(review.reviewedAt)}<br/>
              {review.feedback || "No remark provided."}
            </p>) : <p>Awaiting review.</p>}
          </article>;
        })}
      </div>
    </div>}
  </section></TeamMemberPageLayout>;
}
