import { useId } from "react";

const paper = "var(--art-paper)";
const ink = "var(--art-ink)";
const blue = "var(--art-blue)";
const violet = "var(--art-violet)";
const pink = "var(--art-pink)";
const green = "var(--art-green)";

export function iconKindFor(label) {
  return ({
    Home:"home", Projects:"projects", Tasks:"tasks", Team:"team", "Team Members":"team",
    Phases:"phases", "Project Phases":"phases", Checklists:"checklists",
    Submissions:"submissions", "Daily Progress":"daily", Reports:"reports", Analytics:"chart",
    "Project Links":"links", Messages:"messages", Deadlines:"deadlines", Meetings:"meetings",
    Announcements:"announcements", Notifications:"notifications", Profile:"profile",
    "Review and Approval":"checklists",
  })[label] ?? "file";
}

function Document({ type = "file" }) {
  return <g>
    <path d="M23 10h34l16 16v59H23z" fill={paper} />
    <path d="M57 10v16h16z" fill={blue} />
    {type === "check" ? [38,52,66].map(y => <g key={y}>
      <path d={`M30 ${y}l4 4 7-9`} fill="none" stroke={green} />
      <path d={`M47 ${y}h17`} stroke={violet} />
    </g>) : type === "upload" ? <g fill={pink} stroke={pink}>
      <path d="M44 66V43H34l15-15 15 15H54v23z" />
    </g> : type === "report" ? <g stroke="none">
      <rect x="31" y="57" width="8" height="17" rx="2" fill={blue} />
      <rect x="43" y="46" width="8" height="28" rx="2" fill={violet} />
      <rect x="55" y="36" width="8" height="38" rx="2" fill={pink} />
    </g> : [39,51,63,75].map((y,i) => <path key={y} d={`M32 ${y}h${i===3?21:31}`} stroke={violet} />)}
  </g>;
}

function Clock() {
  return <g>
    <path d="M19 24l-7-7q6-12 20-10l5 7m23 0 5-7q14-2 20 10l-7 7" fill={pink} />
    <circle cx="48" cy="48" r="32" fill={violet} />
    <circle cx="48" cy="48" r="26" fill={paper} />
    <path d="M48 28v4m0 32v4M28 48h4m32 0h4" stroke={blue} />
    <path d="M48 34v14l12 7M27 75l-5 9m47-9 5 9" fill="none" stroke={ink} />
    <circle cx="48" cy="48" r="3" fill={pink} />
  </g>;
}

function Chart() {
  return <g>
    <path d="M13 79h71" fill="none" />
    <rect x="20" y="56" width="14" height="22" rx="3" fill={blue} />
    <rect x="41" y="39" width="14" height="39" rx="3" fill={violet} />
    <rect x="62" y="20" width="14" height="58" rx="3" fill={pink} />
    <path d="M17 43l20-13 13 2 27-19m-12 0h12v12" fill="none" stroke={green} />
  </g>;
}

function Calendar() {
  return <g>
    <rect x="15" y="20" width="66" height="62" rx="8" fill={paper} />
    <path d="M15 28q0-8 8-8h50q8 0 8 8v10H15z" fill={pink} />
    <path d="M30 13v15m36-15v15" stroke={violet} strokeWidth="5" />
    {[0,1].flatMap(r => [0,1,2].map(c => <rect key={`${r}-${c}`}
      x={25+c*17} y={47+r*16} width="11" height="10" rx="2" fill={r===0?blue:violet} stroke="none" />))}
  </g>;
}

function Person({ x = 48, y = 33, color = violet }) {
  return <g>
    <circle cx={x} cy={y} r="13" fill={paper} />
    <path d={`M${x-25} ${y+42}v-8q0-18 25-18t25 18v8z`} fill={color} />
  </g>;
}

function Artwork({ kind }) {
  switch (kind) {
    case "received": return <g>
      <rect x="30" y="12" width="36" height="46" rx="4" fill={paper} />
      <path d="M44 21h8v14h7L48 46 37 35h7z" fill={pink} stroke={pink} />
      <path d="M14 50l9-12h6v14h38V38h6l9 12v26q0 6-6 6H20q-6 0-6-6z" fill={blue} />
      <path d="M14 50h20l5 9h18l5-9h20" fill="none" stroke={ink} />
      <path d="M41 70h14" stroke={paper} strokeWidth="4" />
    </g>;
    case "assigned": return <g>
      <path d="M9 43l78-29-24 66-20-22-14 10 3-23z" fill={blue} />
      <path d="M9 43l78-29-53 31z" fill={paper} />
      <path d="M34 45l53-31-44 44z" fill={violet} />
      <path d="M34 45l9 13-14 10z" fill={pink} />
    </g>;
    case "file": return <Document />;
    case "checklists": return <Document type="check" />;
    case "submissions": case "upload": return <Document type="upload" />;
    case "reports": case "report": return <Document type="report" />;
    case "tasks": return <g>
      <rect x="20" y="17" width="56" height="66" rx="7" fill={violet} />
      <rect x="26" y="25" width="44" height="52" rx="3" fill={paper} />
      <rect x="36" y="12" width="24" height="14" rx="5" fill={blue} />
      {[39,51,63].map(y => <g key={y}>
        <path d={`M31 ${y}l3 3 6-7`} stroke={green} fill="none" />
        <path d={`M46 ${y}h17`} stroke={violet} />
      </g>)}
    </g>;
    case "clock": case "deadlines": return <Clock />;
    case "chart": case "analytics": return <Chart />;
    case "pulse": return <g>
      <rect x="11" y="21" width="74" height="55" rx="12" fill={paper} />
      <path d="M19 50h14l8-18 11 32 9-21 5 7h11" fill="none" stroke={pink} strokeWidth="5" />
      <path d="M23 68h50" stroke={blue} strokeWidth="2" />
    </g>;
    case "target": return <g>
      <circle cx="45" cy="51" r="32" fill={blue} />
      <circle cx="45" cy="51" r="22" fill={paper} />
      <circle cx="45" cy="51" r="11" fill={pink} />
      <path d="M45 51l30-30m-9 0h9v9" fill="none" stroke={violet} strokeWidth="5" />
    </g>;
    case "flag": return <g>
      <path d="M25 15v67m-9 0h34" fill="none" stroke={violet} strokeWidth="5" />
      <path d="M27 18q15-11 29 0t24 0v37q-12 10-25 0t-28 0z" fill={pink} />
    </g>;
    case "daily": case "meetings": return <Calendar />;
    case "home": return <g>
      <path d="M21 41l27-24 27 24v38H21z" fill={paper} />
      <path d="M12 42l36-32 36 32-7 8-29-26-29 26z" fill={pink} />
      <path d="M41 79V53h15v26" fill={blue} />
    </g>;
    case "projects": return <g>
      <path d="M13 27q0-5 5-5h23l8 8h29q5 0 5 5v37H13z" fill={violet} />
      <path d="M12 40h72l-6 35q-1 5-6 5H20q-5 0-6-5z" fill={pink} />
    </g>;
    case "phases": return <g>
      {[0,1,2].map((n) => <path key={n} d={`M14 ${58-n*17}l34-14 34 14-34 14z`}
        fill={[blue,violet,pink][n]} />)}
    </g>;
    case "team": return <g>
      <Person x={32} y={30} color={blue} /><Person x={65} y={37} color={pink} />
    </g>;
    case "profile": return <Person color={pink} />;
    case "messages": return <g>
      <path d="M14 22h60q8 0 8 8v30q0 8-8 8H41L24 81V68H14q-5 0-5-6V30q0-8 5-8z" fill={blue} />
      {[30,47,64].map(x => <circle key={x} cx={x} cy="45" r="4" fill={paper} stroke="none" />)}
    </g>;
    case "links": return <g fill="none" strokeWidth="7">
      <path d="M40 58l-7 7a12 12 0 0 1-17-17l14-14a12 12 0 0 1 17 0" stroke={blue} />
      <path d="M56 38l7-7a12 12 0 0 1 17 17L66 62a12 12 0 0 1-17 0M34 62l28-28" stroke={pink} />
    </g>;
    case "announcements": return <g>
      <path d="M19 36l51-18v50L19 51z" fill={blue} />
      <path d="M70 17h9v52h-9zM20 51l7 24h14l-8-20z" fill={pink} />
      <rect x="12" y="35" width="13" height="18" rx="4" fill={violet} />
    </g>;
    case "notifications": return <g>
      <path d="M20 65q8-8 8-23a20 20 0 0 1 40 0q0 15 8 23z" fill={blue} />
      <path d="M20 65h56v7H20z" fill={violet} />
      <circle cx="48" cy="78" r="6" fill={pink} />
      <circle cx="48" cy="19" r="5" fill={pink} />
    </g>;
    default: return <Document />;
  }
}

export default function TaskIllustration({ kind }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const paints = { paper:"var(--art-paper-base)", blue:"var(--blue)", violet:"var(--second)", pink:"var(--data)", green:"var(--good)" };
  const style = Object.fromEntries(Object.keys(paints).map(name=>[`--art-${name}`,`url(#${id}-${name})`]));
  return <svg className="task-illustration" viewBox="0 0 96 96" aria-hidden="true" focusable="false"
    style={style} fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <defs>{Object.entries(paints).map(([name,color])=><linearGradient key={name} id={`${id}-${name}`} x1="0" y1="0" x2="1" y2="1">
      <stop stopColor="var(--art-highlight)" />
      <stop offset=".34" stopColor={color} />
      <stop offset="1" stopColor={`color-mix(in srgb, ${color} 72%, var(--shade))`} />
    </linearGradient>)}</defs>
    <Artwork kind={kind} />
  </svg>;
}
