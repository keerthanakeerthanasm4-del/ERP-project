import { API_URL } from "../api.js";
import { useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  CalendarDays,
  Search,
  Send,
  CheckCircle2,
  Upload,
  X,
  Paperclip,
  List,
  Grid2X2,
  Target,
  BookOpen,
  Code2,
  Sparkles,
  GraduationCap,
  Laptop,
  Database,
  CalendarCheck,
  FileCheck,
  Pencil,
  ClipboardCheck,
  AlarmClock,
  Bell,
  BriefcaseBusiness,
  FileText,
  FolderOpen,
  ListChecks,
  Lightbulb,
  MessageCircle,
  Rocket,
  Settings,
  ShieldCheck,
  Star,
  Trophy,
  Workflow,
  Zap,
  ChartNoAxesCombined,
  UsersRound
} from "lucide-react";
import "./Tasks.css";

function TaskCenterBanner({ theme }) {
  const mode = theme === "silver" ? "ice" : "midnight";
  const id = "task-clay-" + mode;
  const paint = name => "url(#" + id + "-" + name + ")";
  const connections = [
    "M96 137 Q75 133 61 111",
    "M49 88 Q52 70 69 65",
    "M113 42 Q125 25 140 28",
    "M201 29 Q218 26 229 43",
    "M270 72 Q283 72 288 85",
    "M281 120 Q261 137 239 132"
  ];
  const gear = (radius, teeth) => {
    const points = Array.from({ length: teeth * 4 }, (_, i) => {
      const angle = i * Math.PI * 2 / (teeth * 4);
      const r = radius * (i % 4 === 0 || i % 4 === 3 ? .76 : 1);
      return [Math.cos(angle) * r, Math.sin(angle) * r];
    });
    const midpoint = (a, b) => ((a[0]+b[0])/2).toFixed(2) + " " + ((a[1]+b[1])/2).toFixed(2);
    return "M" + midpoint(points.at(-1), points[0]) + points.map((p, i) =>
      " Q" + p[0].toFixed(2) + " " + p[1].toFixed(2) + " " + midpoint(p, points[(i+1)%points.length])
    ).join("") + " Z";
  };

  return (
    <section className="tm-task-heading">
      <style>{`
        .tm-tasks-page .tm-task-heading {
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px; margin: 0 0 20px; min-width: 0;
        }
        .tm-task-heading-copy { min-width: 0; }
        .tm-tasks-page .tm-task-heading h1 {
          margin: 0; color: var(--n-text);
          font: 600 clamp(29px, 3vw, 48px)/1.08 Georgia, "Times New Roman", serif;
          letter-spacing: -1.2px;
        }
        .tm-tasks-page .tm-task-heading p {
          margin: 7px 0 0; color: var(--n-muted);
          font-size: clamp(12px, 1.1vw, 18px); line-height: 1.4;
        }
        .tm-tasks-page .tm-task-illustrations {
          display: block; width: clamp(250px, 32vw, 480px); max-width: 54%;
          flex: 0 0 auto;
        }
        .tm-task-illustrations .bio-midnight {
          --bio-bg: #100E18; --bio-secondary: #211B30; --bio-plum: #211B30;
          --bio-purple: #51475C; --bio-lavender: #D2B7FF; --bio-accent: #FF947D;
          --bio-soft: #D3C9DB; --bio-paper: #F3EDF9; --bio-muted: #B4AABF;
        }
        .tm-task-illustrations .bio-ice {
          --bio-bg: #DDE3E8; --bio-secondary: #DDE3E8; --bio-plum: #3A0F34;
          --bio-purple: #62465F; --bio-lavender: #DED0DF; --bio-accent: #EAAA00;
          --bio-soft: #EAAA00; --bio-paper: #FFFFFF; --bio-muted: #62465F;
        }
        .tm-task-illustrations svg {
          display: block; width: 100%; height: auto;
          pointer-events: none; animation: none; transition: none;
        }
        .tm-task-illustrations .task-clay-float {
          animation: tm-task-clay-bob 4s ease-in-out infinite;
          animation-delay: var(--float-delay, 0s);
        }
        @keyframes tm-task-clay-bob { 0%, 100% { translate: 0 0; } 50% { translate: 0 -4px; } }
        @media (prefers-reduced-motion: reduce) {
          .tm-task-illustrations .task-clay-float, .tm-task-illustrations .task-clay-dot { animation: none; }
          .tm-task-illustrations .task-clay-dot { display: none; }
        }
        @media (max-width: 600px) {
          .tm-tasks-page .tm-task-heading { flex-direction: column; align-items: flex-start; gap: 10px; }
          .tm-tasks-page .tm-task-illustrations { max-width: 100%; width: min(100%, 320px); align-self: center; }
        }
      `}</style>
      <div className="tm-task-heading-copy">
        <h1>Task Center</h1>
        <p>Your Assigned Work • Deadlines • Submissions</p>
        <span className="tm-task-hero-role"><UsersRound size={18}/> Role: Team Member</span>
      </div>
      <div className="tm-task-illustrations" aria-hidden="true">
            <svg className={"bio-" + mode} viewBox="0 0 340 170">
              <defs>
                <radialGradient id={id+"-backdrop"}>
                  <stop stopColor="var(--bio-bg)"/>
                  <stop offset=".65" stopColor="var(--bio-secondary)" stopOpacity=".8"/>
                  <stop offset="1" stopColor="var(--bio-secondary)" stopOpacity="0"/>
                </radialGradient>
                <radialGradient id={id+"-clay"} cx="24%" cy="12%" r="95%">
                  <stop stopColor="var(--bio-lavender)"/>
                  <stop offset=".4" stopColor="var(--bio-purple)"/>
                  <stop offset="1" stopColor="var(--bio-plum)"/>
                </radialGradient>
                <radialGradient id={id+"-gold"} cx="26%" cy="15%" r="90%">
                  <stop stopColor="var(--bio-soft)"/>
                  <stop offset=".48" stopColor="var(--bio-accent)"/>
                  <stop offset="1" stopColor="var(--bio-purple)"/>
                </radialGradient>
                <linearGradient id={id+"-edge"} x1="0" y1="0" x2=".7" y2="1">
                  <stop stopColor="var(--bio-purple)"/><stop offset="1" stopColor="var(--bio-plum)"/>
                </linearGradient>
                <linearGradient id={id+"-paper"} x1="0" y1="0" x2=".75" y2="1">
                  <stop stopColor="var(--bio-paper)"/><stop offset=".55" stopColor="var(--bio-paper)"/>
                  <stop offset="1" stopColor="var(--bio-muted)"/>
                </linearGradient>
                <radialGradient id={id+"-shadow"}>
                  <stop stopColor="var(--bio-plum)" stopOpacity=".42"/>
                  <stop offset="1" stopColor="var(--bio-plum)" stopOpacity="0"/>
                </radialGradient>
              </defs>
              <ellipse cx="170" cy="85" rx="170" ry="82" fill={paint("backdrop")}/>
              {/* Each link has its own path and a dot. The dots travel in sequence. */}
              {connections.map((path, index) => {
                const pathId = id + "-link-" + index;
                const start = index / connections.length + .008;
                const end = (index + 1) / connections.length - .008;
                const middle = (start + end) / 2;
                return <g key={pathId}>
                  <path id={pathId} d={path} fill="none" stroke="var(--bio-accent)" strokeWidth="1.1" strokeLinecap="round" opacity=".75"/>
                  <circle className="task-clay-dot" r="2" fill="var(--bio-soft)" opacity="0">
                    <animateMotion dur="12s" repeatCount="indefinite" calcMode="linear"
                      keyTimes={`0;${start};${end};1`} keyPoints="0;0;1;1">
                      <mpath href={"#"+pathId}/>
                    </animateMotion>
                    <animate attributeName="opacity" dur="12s" repeatCount="indefinite"
                      keyTimes={`0;${start};${start+.02};${middle};${end-.02};${end};1`}
                      values="0;0;1;.65;1;0;0"/>
                  </circle>
                </g>;
              })}
              {/* Three sculpted people. */}
              <g className="task-clay-float" style={{ "--float-delay": "-.4s" }} transform="translate(170 32) scale(1.3)">
                <ellipse cy="13" rx="23" ry="4" fill={paint("shadow")}/>
                <g transform="translate(-13 1)">
                  <path d="M-7 9 Q-8 1 -2 0 Q5 -1 7 8 Q7 11 0 11 Q-6 11 -7 9Z" fill={paint("clay")}/>
                  <circle cy="-5" r="4.6" fill={paint("clay")}/>
                </g>
                <g transform="translate(13 1)">
                  <path d="M-7 9 Q-8 1 -2 0 Q5 -1 7 8 Q7 11 0 11 Q-6 11 -7 9Z" fill={paint("clay")}/>
                  <circle cy="-5" r="4.6" fill={paint("clay")}/>
                </g>
                <path d="M-9 10 Q-10 1 -4 0 Q0 -3 5 0 Q10 2 9 10 Q1 14 -9 10Z" fill={paint("gold")}/>
                <circle cy="-7" r="6" fill={paint("gold")}/>
                <g stroke="var(--bio-accent)" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M0 -17 V-21 M-8 -15 L-11 -19 M8 -15 L11 -19"/>
                </g>
              </g>
              {/* Checklist with raised rows and a clip. */}
              <g className="task-clay-float" style={{ "--float-delay": "-1.1s", animationDuration: "4.6s" }} transform="translate(90 57) rotate(-13) scale(1.2)">
                <ellipse cy="20" rx="15" ry="4" fill={paint("shadow")}/>
                <rect x="-12" y="-16" width="24" height="34" rx="4" fill={paint("edge")}/>
                <rect x="-12" y="-18" width="24" height="33" rx="4" fill={paint("gold")}/>
                <rect x="-9.5" y="-15.5" width="19" height="28" rx="2.5" fill={paint("edge")}/>
                <rect x="-5" y="-20" width="10" height="5" rx="2" fill={paint("clay")}/>
                {[-10,-3,4].map(y => <g key={y}>
                  <rect x="-7.5" y={y} width="5" height="5" rx="1.3" fill={paint("gold")}/>
                  <path d={"M-6.7 "+(y+2.5)+" l1.1 1.2 2 -2.4"} fill="none" stroke="var(--bio-paper)" strokeWidth=".9" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d={"M0 "+(y+2.4)+" H7"} stroke="var(--bio-lavender)" strokeWidth="1.6" strokeLinecap="round"/>
                </g>)}
              </g>
              {/* Calendar and attached clock. */}
              <g className="task-clay-float" style={{ "--float-delay": "-2s", animationDuration: "5s" }} transform="translate(249 57) rotate(12) scale(1.2)">
                <ellipse cy="19" rx="17" ry="4" fill={paint("shadow")}/>
                <rect x="-13" y="-15" width="26" height="32" rx="4" fill={paint("edge")}/>
                <rect x="-13" y="-17" width="26" height="32" rx="4" fill={paint("gold")}/>
                <rect x="-11.5" y="-15.5" width="23" height="29" rx="3" fill={paint("clay")}/>
                <rect x="-10.5" y="-10" width="21" height="22" rx="2" fill={paint("paper")}/>
                {[-7,6].map(x => <rect key={x} x={x} y="-20" width="3" height="7" rx="1.5" fill={paint("gold")}/>)}
                {[0,1,2].map(row => [0,1,2].map(col =>
                  <rect key={row+"-"+col} x={-8+col*5.8} y={-7+row*5.7} width="4" height="4" rx="1"
                    fill={row===1 && col===1 ? paint("gold") : paint("clay")}/>))}
                <g transform="translate(11 13)">
                  <circle cy="1.5" r="6.5" fill={paint("edge")}/>
                  <circle r="6.5" fill={paint("gold")}/>
                  <circle r="4.6" fill={paint("paper")}/>
                  <path d="M0 -3 V0 L2.5 1.6" fill="none" stroke="var(--bio-plum)" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"/>
                </g>
              </g>
              {/* Two rounded clay gears. */}
              {[[49,101,10],[32,120,6]].map(([x,y,r]) =>
                <g key={x} transform={"translate("+x+" "+y+")"}>
                  <g className="task-clay-float" style={{ animationDuration: x === 49 ? "4.3s" : "5.2s", "--float-delay": "-1.5s" }}>
                  <path d={gear(r, 8)} transform="translate(0 1.5)" fill={paint("edge")}/>
                  <path d={gear(r, 8)} fill={paint("gold")}/>
                  <circle r={r*.42} fill={paint("edge")}/>
                  <circle r={r*.24} fill="var(--bio-bg)"/>
                  </g>
                </g>)}
              {/* Open laptop with a single coding screen. */}
              <g className="task-clay-float" style={{ "--float-delay": "-.8s", animationDuration: "4.8s" }} transform="translate(301 105) rotate(10) scale(1.15)">
                <ellipse cy="15" rx="18" ry="4" fill={paint("shadow")}/>
                <rect x="-15" y="-12" width="30" height="22" rx="2.8" fill={paint("edge")}/>
                <rect x="-15" y="-14" width="30" height="22" rx="2.8" fill={paint("clay")}/>
                <rect x="-12.5" y="-11.5" width="25" height="17" rx="1.5" fill="var(--bio-plum)"/>
                <path d="M-4 -5 l-4 3 4 3 M4 -5 l4 3 -4 3 M2 -7 l-4 10"
                  fill="none" stroke="var(--bio-lavender)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M-15 7 L15 7 19 12 Q20 14 16 14 H-16 Q-19 14 -19 12Z" fill={paint("clay")}/>
                <path d="M-17 12 H17" stroke="var(--bio-lavender)" strokeWidth=".8" strokeLinecap="round"/>
              </g>
              {/* Curved book covers and layered pages. */}
              <g className="task-clay-float" style={{ "--float-delay": "-1.8s", animationDuration: "5.1s" }} transform="translate(170 128) scale(1.5)">
                <ellipse cy="23" rx="48" ry="6" fill={paint("shadow")}/>
                {[-1,1].map(side => <g key={side} transform={"scale("+side+" 1)"}>
                  <path d="M0 14 C12 4 29 1 42 7 Q45 8 46 11 L48 16 Q48 18 45 18 C29 13 13 16 0 22Z" fill={paint("gold")}/>
                  <path d="M0 11 C13 0 29 -2 40 3 Q43 4 44 7 L46 13 C29 9 13 14 0 20Z" fill={paint("paper")}/>
                  <path d="M2 16 C15 6 30 4 43 9 M3 18 C17 9 31 7 44 12 M5 20 C18 12 33 10 45 15"
                    fill="none" stroke="var(--bio-muted)" strokeWidth=".65" strokeLinecap="round"/>
                  <path d="M0 8 C11 -4 28 -8 40 -3 Q43 -2 44 1 L45 5 C30 1 13 8 0 17Z" fill={paint("paper")}/>
                  <path d="M5 10 C16 1 29 -3 39 0" stroke="var(--bio-paper)" strokeWidth="1" fill="none" strokeLinecap="round"/>
                </g>)}
                <path d="M-2 15 Q0 12 2 15 L3 20 Q0 23 -3 20Z" fill={paint("edge")}/>
              </g>
            </svg>
      </div>
    </section>
  );
}

function TaskPageOverrides() {
  return <style>{`
    .tm-tasks-page .tm-task-tabs { gap: clamp(24px, 3vw, 42px); }
    .tm-tasks-page .tm-task-tabs button { padding: 16px 8px; font-size: 18px; line-height: 1.35; }
    .tm-tasks-page .tm-task-tabs button span { font-size: 15px; }
    .tm-tasks-page .tm-task-number { display: grid !important; place-items: center !important; flex: 0 0 42px;
      width: 42px !important; height: 42px !important; padding: 0 !important; border-radius: 12px !important;
      color: var(--n-text) !important; background: color-mix(in srgb,var(--n-action) 30%,var(--n-surface)) !important;
      border: 1px solid color-mix(in srgb,var(--n-action) 30%,var(--n-border)) !important; }
    .tm-tasks-page .tm-task-number svg { display: block; margin: auto; }
    .tm-tasks-page .tm-task-name-cell strong { font-size: 17px !important; white-space: normal !important;
      overflow: visible !important; text-overflow: clip !important; line-height: 1.3; }
    .tm-tasks-page .tm-task-name-cell small { color: var(--n-muted) !important; font-size: 15px !important;
      line-height: 1.35; white-space: normal; overflow-wrap: anywhere; }
    .tm-tasks-page[data-theme="silver"] .tm-task-name-cell small {
      color: color-mix(in srgb,#3A0F34 30%,#62465F) !important;
    }
    .tm-tasks-page .tm-task-row-actions { justify-content: center; }
    .tm-tasks-page .tm-task-row-actions button { display: inline-flex; align-items: center; justify-content: center; }
    .tm-tasks-page .tm-task-date { color: var(--n-text) !important; font-size: 14px !important; font-weight: 750 !important; }
    .tm-tasks-page .tm-task-date svg { color: var(--n-action) !important; }
    .tm-tasks-page .tm-priority-badge, .tm-tasks-page .tm-status-badge {
      min-height: 26px; padding: 3px 10px !important; border-radius: 999px !important; font-size: 12px !important;
      font-weight: 700 !important; line-height: 1.4; box-shadow: inset 0 1px 0 #FFFFFF55, 0 2px 5px #211B3018; }
    .tm-tasks-page .tm-priority-badge.high { color: #9B1531 !important; background: #FFD0D5 !important; border: 1px solid #F4A8B1 !important; }
    .tm-tasks-page .tm-priority-badge.medium { color: #634000 !important; background: #F8DEA0 !important; border: 1px solid #E8C46E !important; }
    .tm-tasks-page .tm-priority-badge.low { color: #244B21 !important; background: #C7EFBD !important; border: 1px solid #A5D999 !important; }
    .tm-tasks-page .tm-status-badge.to-do { color: #634000 !important; background: #F8DEA0 !important; border: 1px solid #E8C46E !important; }
    .tm-tasks-page .tm-status-badge.in-progress { color: #421263 !important; background: #E0C5FA !important; border: 1px solid #D6B5F1 !important; }
    .tm-tasks-page .tm-status-badge.review { color: #9B1531 !important; background: #FFD0D5 !important; border: 1px solid #F4A8B1 !important; }
    .tm-tasks-page .tm-status-badge.completed { color: #244B21 !important; background: #C7EFBD !important; border: 1px solid #A5D999 !important; }
    .tm-tasks-page[data-theme="dark"] .tm-priority-badge.high,
    .tm-tasks-page[data-theme="dark"] .tm-status-badge.review { color: #FFB9A8 !important; background: #4D3037 !important; border-color: #965766 !important; }
    .tm-tasks-page[data-theme="dark"] .tm-priority-badge.medium,
    .tm-tasks-page[data-theme="dark"] .tm-status-badge.to-do { color: #FFE0A0 !important; background: #483527 !important; border-color: #9E7545 !important; }
    .tm-tasks-page[data-theme="dark"] .tm-priority-badge.low,
    .tm-tasks-page[data-theme="dark"] .tm-status-badge.completed { color: #BCECB4 !important; background: #263E32 !important; border-color: #54845F !important; }
    .tm-tasks-page[data-theme="dark"] .tm-status-badge.in-progress { color: #E8C2FF !important; background: #493058 !important; border-color: #82569A !important; }
    .tm-tasks-page .tm-submit-task, .tm-tasks-page .tm-checklist-button { border-radius: 999px !important; }
    .tm-tasks-page:not([data-theme="silver"]) .tm-submit-task {
      min-height: 34px; padding: 7px 12px; border-radius: 999px !important;
      color: #211B30 !important; background: var(--n-accent) !important;
      border: 1px solid var(--n-accent) !important;
      box-shadow: inset 0 1px 0 #FFFFFF55, 0 3px 10px color-mix(in srgb,var(--n-accent) 24%,transparent) !important; }
    .tm-tasks-page:not([data-theme="silver"]) .tm-checklist-button {
      min-height: 34px; padding: 7px 12px; border-radius: 999px !important;
      color: #F3EDF9 !important; background: linear-gradient(145deg,#8753A5,#704185) !important;
      border: 1px solid #A477B7 !important; box-shadow: inset 0 1px 0 #FFFFFF30, 0 3px 9px #00000035 !important; }
    .tm-tasks-page .tm-submission-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center;
      padding: 20px; overflow-y: auto; background: #100E18B8; backdrop-filter: blur(7px); }
    .tm-tasks-page .tm-submission-card { position: relative; width: min(100%,620px); max-height: min(90vh,860px); overflow: auto;
      padding: clamp(22px,3vw,34px); border-radius: 22px; color: var(--n-text); background: var(--n-surface);
      border: 1px solid var(--n-border); box-shadow: 0 24px 75px #00000055, inset 0 1px 0 #FFFFFF25; }
    .tm-tasks-page .tm-submission-card h2 { margin: 6px 42px 8px 0; font-size: clamp(23px,2.5vw,32px); line-height: 1.2; }
    .tm-tasks-page .tm-submission-project { color: var(--n-action); font-size: 14px; font-weight: 700; }
    .tm-tasks-page .tm-submission-description { margin: 0 0 20px; color: var(--n-muted); line-height: 1.55; }
    .tm-tasks-page .tm-submission-close { position: absolute; top: 18px; right: 18px; display: grid; place-items: center;
      width: 38px; height: 38px; border-radius: 12px; color: var(--n-text); background: var(--n-nav); }
    .tm-tasks-page .tm-submission-form { display: grid; gap: 14px; }
    .tm-tasks-page .tm-submission-field { display: grid; gap: 7px; font-weight: 650; }
    .tm-tasks-page .tm-submission-file { display: grid; justify-items: center; gap: 8px; padding: 20px; border: 1px dashed var(--n-action);
      border-radius: 15px; color: var(--n-action); background: color-mix(in srgb,var(--n-action) 12%,var(--n-surface)); text-align: center; }
    .tm-tasks-page .tm-submission-file input { max-width: 100%; color: var(--n-text); font: inherit; font-size: 13px; }
    .tm-tasks-page .tm-submission-input, .tm-tasks-page .tm-submission-form textarea { width: 100%; padding: 12px 13px;
      border: 1px solid var(--n-border); border-radius: 11px; color: var(--n-text); background: var(--n-nav); font: inherit; }
    .tm-tasks-page .tm-submission-form textarea { min-height: 86px; resize: vertical; }
    .tm-tasks-page .tm-submission-or { display: flex; align-items: center; gap: 12px; color: var(--n-muted); font-size: 12px; font-weight: 700; }
    .tm-tasks-page .tm-submission-or::before, .tm-tasks-page .tm-submission-or::after { content: ""; height: 1px; flex: 1; background: var(--n-border); }
    .tm-tasks-page .tm-submission-error { color: #C52D43; font-weight: 650; }
    .tm-tasks-page[data-theme="dark"] .tm-submission-error { color: #FF947D; }
    .tm-tasks-page .tm-submission-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 4px; }
    .tm-tasks-page .tm-submission-actions button { min-height: 42px; padding: 9px 16px; border: 1px solid var(--n-border); border-radius: 12px; font: inherit; font-weight: 700; }
    .tm-tasks-page .tm-submission-cancel { color: var(--n-text); background: var(--n-nav); }
    .tm-tasks-page .tm-submission-confirm { color: var(--n-ink); background: color-mix(in srgb,var(--n-accent) 30%,var(--n-surface)); }
    .tm-tasks-page[data-theme="dark"] .tm-submission-confirm { color: var(--n-text); background: color-mix(in srgb,var(--n-accent) 30%,var(--n-nav)); }
    @media (max-width:600px) { .tm-tasks-page .tm-task-tabs { gap: 18px; } .tm-tasks-page .tm-task-tabs button { font-size: 16px; }
      .tm-tasks-page .tm-submission-overlay { padding: 12px; } .tm-tasks-page .tm-submission-card { border-radius: 18px; } }
  `}</style>;
}

function taskIconFor(title) {
  const name = String(title || "").toLowerCase();
  if (/database|sql|schema|data model/.test(name)) return Database;
  if (/api|code|integration|develop|program/.test(name)) return Code2;
  if (/test|dashboard|monitor|ui|frontend/.test(name)) return Laptop;
  if (/config|deploy|setup|build/.test(name)) return Settings;
  return FileText;
}

const tabs = ["All Tasks", "To Do", "In Progress", "Review", "Completed"];
export default function Tasks({
  theme = "dark",
  onOpenChecklist = () => {},
}) {
  const [tasks, setTasks] = useState([]);
  const [activeTab, setActiveTab] = useState("All Tasks");
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("All");

  const [view, setView] = useState("list");
  const [selectedTask, setSelectedTask] = useState(null);
const [selectedFile, setSelectedFile] = useState(null);
const [submissionLink, setSubmissionLink] = useState("");
const [submissionDescription, setSubmissionDescription] = useState("");
const [submitError, setSubmitError] = useState("");
const [saving, setSaving] = useState(false);

    useEffect(() => {
    const token =
      localStorage.getItem("token") ||
      sessionStorage.getItem("token");

    if (!token) return;

    const controller = new AbortController();

    async function loadTasks() {
      try {
        const response = await fetch(
          `${API_URL}/api/team-member/tasks`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load tasks.");
        }

        const statusLabels = {
          TODO: "To Do",
          IN_PROGRESS: "In Progress",
          SUBMITTED: "Review",
          COMPLETED: "Completed",
        };

        const loadedTasks = (data.tasks || []).map(task => ({
          id: task.individualTaskId,
          title: task.title || "",
          description: task.description || "",
          category:
            task.project?.projectName ||
            task.phase?.phaseName ||
            "",
          comments: task.comments ?? 0,
          priority: task.priority
            ? task.priority[0] + task.priority.slice(1).toLowerCase()
            : "Medium",
          status: statusLabels[task.status] || task.status,
          deadline: task.deadline
            ? new Date(task.deadline).toLocaleDateString()
            : "—",
        }));
        setTasks(loadedTasks);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Unable to load assigned tasks:", error);
        }
      }
    }

    loadTasks();

    return () => controller.abort();
  }, []);

  async function submitTask(event) {
    event.preventDefault();

    if (!selectedTask || saving) return;

    const trimmedLink = submissionLink.trim();
    if (!selectedFile && !trimmedLink) {
      setSubmitError("Attach a file or add a link before submitting.");
      return;
    }

    if (trimmedLink) {
      try {
        const parsedLink = new URL(trimmedLink);
        if (!["http:", "https:"].includes(parsedLink.protocol)) throw new Error();
      } catch {
        setSubmitError("Enter a valid link beginning with https:// or http://.");
        return;
      }
    }

    if (selectedFile && selectedFile.size > 3 * 1024 * 1024) {
      setSubmitError("File must be 3 MB or smaller.");
      return;
    }

    const token =
      localStorage.getItem("token") ||
      sessionStorage.getItem("token");

    if (!token) {
      setSubmitError("Please sign in again.");
      return;
    }

    setSaving(true);
    setSubmitError("");

    try {
      // The current API accepts file attachments. Represent a link-only
      // submission as an Internet Shortcut attachment for that API.
      const attachment = selectedFile || new File(
        [`[InternetShortcut]\r\nURL=${trimmedLink}\r\n`],
        `${selectedTask.title.replace(/[^a-z0-9-_]+/gi, "-") || "submission"}.url`,
        { type: "application/internet-shortcut" }
      );
      const fileData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(attachment);
      });

      const response = await fetch(
        `${API_URL}/api/team-member/tasks/${selectedTask.id}/submissions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fileName: attachment.name,
            fileType: attachment.type || "application/octet-stream",
            fileData,
            description: [submissionDescription, selectedFile && trimmedLink ? `Reference link: ${trimmedLink}` : ""].filter(Boolean).join("\n\n"),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Submission failed.");
      }

      setTasks(current =>
        current.map(task =>
          task.id === selectedTask.id
            ? { ...task, status: "Review" }
            : task
        )
      );

      setSelectedTask(null);
      setSelectedFile(null);
      setSubmissionLink("");
      setSubmissionDescription("");
    } catch (error) {
      setSubmitError(error.message || "Submission failed.");
    } finally {
      setSaving(false);
    }
  }

  const counts = useMemo(() => ({
    "All Tasks": tasks.length,
    "To Do": tasks.filter(t => t.status === "To Do").length,
    "In Progress": tasks.filter(t => t.status === "In Progress").length,
    "Review": tasks.filter(t => t.status === "Review").length,
    "Completed": tasks.filter(t => t.status === "Completed").length
  }), [tasks]);
  const completedCount = tasks.filter(
  task => task.status === "Completed"
).length;

const completionRate = tasks.length
  ? Math.round((completedCount / tasks.length) * 100)
  : 0;

  const filteredTasks = tasks.filter(task => {
    const matchesTab =
      activeTab === "All Tasks" || task.status === activeTab;

    const matchesPriority =
      priority === "All" || task.priority === priority;

    const matchesSearch =
      `${task.title} ${task.category}`
        .includes(search.toLowerCase());

    return matchesTab && matchesPriority && matchesSearch;
  });

  
  return (
    <div className="tm-tasks-page" data-theme={theme === "star" ? "dark" : theme}>
      <TaskPageOverrides />
     <TaskCenterBanner theme={theme}/>
      <div className="tm-tasks-toolbar">
        <div className="tm-tasks-title">
          <ClipboardList size={23} />
          <h1>All Tasks</h1>
          <span className="tm-total-badge">{tasks.length} tasks</span>
       
       </div>

        <div className="tm-tasks-controls">
          <label className="tm-task-search">
            <Search size={17} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tasks..."
            />
          </label>

          <select
            className="tm-priority-select"
            value={priority}
            onChange={e => setPriority(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="All">All priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <button
            className={`tm-view-button ${view === "list" ? "active" : ""}`}
            onClick={() => setView("list")}
            aria-label="List view"
          >
            <List size={19} />
          </button>

          <button
            className={`tm-view-button ${view === "grid" ? "active" : ""}`}
            onClick={() => setView("grid")}
            aria-label="Grid view"
          >
            <Grid2X2 size={19} />
          </button>
        </div>
      </div>

      <div className="tm-task-tabs">
        {tabs.map(tab => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
            <span>{counts[tab]}</span>
            
          </button>
        ))}
      </div>

      <div className={`tm-task-table-wrap ${view === "grid" ? "grid-view" : ""}`}>
        <div className="tm-task-table-header">
  <span>TASK NAME</span>
  <span>PRIORITY</span>
  <span>DUE DATE</span>
  <span>STATUS</span>
  <span>ACTIONS</span>
</div>{filteredTasks.length === 0 ? (
  <div className="tm-empty-tasks">
    <div className="tm-empty-icon">
      <ClipboardList size={38} />
    </div>

    <h3>No Tasks Assigned</h3>
    <p>Your assigned tasks will appear here.</p>
  </div>
) : (
  filteredTasks.map(task => {
    const TaskIcon = taskIconFor(task.title);
    return (
    <div className="tm-task-row" key={task.id}>

      <div className="tm-task-name-cell">
        <span className="tm-task-number"><TaskIcon size={19}/></span>
        <div>
          <strong>{task.title}</strong>
          <small>
            {task.category} · {task.comments} comments
          </small>
        </div>
      </div>

      <div>
        <span className={`tm-priority-badge ${task.priority.toLowerCase()}`}>
          <i />
          {task.priority}
        </span>
      </div>

      <div className="tm-task-date">
        <CalendarDays size={14} />
        {task.deadline}
      </div>

      <div>
        <span className={`tm-status-badge ${task.status.toLowerCase().replace(" ", "-")}`}>
          {task.status}
        </span>
      </div>

      <div className="tm-task-row-actions">
        <button
          className="tm-submit-task"
          disabled={task.status === "Completed"}
          onClick={() => {
            setSelectedTask(task);
            setSelectedFile(null);
            setSubmissionLink("");
            setSubmissionDescription("");
            setSubmitError("");
          }}
        >
          <Send size={14} />
          Submit
        </button>

        <button
          className="tm-checklist-button"
          onClick={() => onOpenChecklist(task.id)}
        >
          <CheckCircle2 size={15} />
          Checklist
        </button>
      </div>

    </div>
  )})
)}
        {filteredTasks.length === 0 && (
          <div className="tm-task-empty">
            No tasks found. Try changing your search or filters.
          </div>
        )}
        {selectedTask && (
          <div className="tm-submission-overlay" role="presentation" onMouseDown={event => {
            if (event.target === event.currentTarget && !saving) {
              setSelectedTask(null);
              setSubmitError("");
            }
          }}>
            <section className="tm-submission-card" role="dialog" aria-label="Submit task" aria-modal="true">
              <button className="tm-submission-close" type="button" aria-label="Close submission"
                disabled={saving} onClick={() => { setSelectedTask(null); setSubmitError(""); }}>
                <X size={20}/>
              </button>
              <span className="tm-submission-project">{selectedTask.category || "Project submission"}</span>
              <h2>{selectedTask.title}</h2>
              <p className="tm-submission-description">{selectedTask.description || "Submit your work for this task."}</p>
              <form className="tm-submission-form" onSubmit={submitTask}>
                <label className="tm-submission-field">
                  Attach a file
                  <span className="tm-submission-file">
                    <Upload size={23}/>
                    <strong>{selectedFile?.name || "Choose a file to attach"}</strong>
                    <input type="file" onChange={event => setSelectedFile(event.target.files?.[0] || null)}/>
                  </span>
                </label>
                <span className="tm-submission-or">OR ADD A LINK</span>
                <label className="tm-submission-field">
                  Submission link
                  <input className="tm-submission-input" type="url" inputMode="url" placeholder="https://example.com/your-work"
                    value={submissionLink} onChange={event => setSubmissionLink(event.target.value)}/>
                </label>
                <label className="tm-submission-field">
                  Description
                  <textarea value={submissionDescription} onChange={event => setSubmissionDescription(event.target.value)} maxLength={2000}
                    placeholder="Describe the work you are submitting (optional)"/>
                </label>
                {submitError && <p className="tm-submission-error" role="alert">{submitError}</p>}
                <div className="tm-submission-actions">
                  <button className="tm-submission-cancel" type="button" disabled={saving} onClick={() => {
                    setSelectedTask(null); setSelectedFile(null); setSubmissionLink(""); setSubmissionDescription(""); setSubmitError("");
                  }}>Cancel</button>
                  <button className="tm-submission-confirm" type="submit" disabled={saving}>
                    {saving ? "Submitting..." : "Submit"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>

      
    </div>
  );
}
