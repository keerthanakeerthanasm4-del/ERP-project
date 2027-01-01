import { useEffect, useMemo, useState } from "react";
import {
  Bell, CalendarDays, ClipboardList, Clock, FileCheck,
  Layers, LayoutDashboard, ListChecks, Megaphone, Menu, Palette, Search, UserRound, Users,
} from "lucide-react";
import girl from "../assets/girl.webp";
import NexusMark from "../NexusMark.jsx";
import HeroDecor from "./HeroDecor.jsx";
import { approvedProjectPhases, daysUntil, derive, selectProjectData, showDate } from "./derive.js";
import { CountUp, Tilt } from "./three.jsx";
import { CompletionChart, PhaseBoxes, TaskChart } from "./Charts.jsx";
import DailyProgressLine from "./DailyProgressLine.jsx";
import { useProjectHistory } from "./useProjectHistory.js";
import { recordedProjectSeries } from "./projectProgress.js";
import { useMemberHistory } from "./useMemberHistory.js";
import WorkspacePages from "./WorkspacePages.jsx";
import TeamPerformance from "./TeamPerformance.jsx";
import SectionBanner from "./SectionBanner.jsx";
import TaskIllustration from "./TaskIllustration.jsx";
import "./dashboard.css";

const MODES = {
  midnight: "Midnight", silver: "Silver",
};
const NAV = [
  ["home", "Home", LayoutDashboard],
  ["tasks", "Tasks", ListChecks],
  ["phases", "Phases", Layers],
  ["checklists", "Checklists", ClipboardList],
  ["team", "Team Members", Users],
  ["submissions", "Submissions", FileCheck],
];
const MORE = [
  ["Deadlines", "deadlines", Clock], ["Meetings", "meetings", CalendarDays],
  ["Announcements", "announcements", Megaphone], ["Notifications", "notifications", Bell], ["Profile", "profile", UserRound],
];

const readMode = () => {
  try {
    const saved = localStorage.getItem("nexus-mode");
    return Object.keys(MODES).includes(saved) ? saved : "midnight";
  } catch {
    return "midnight";
  }
};
const dayText = (n) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);

export default function TeamLeadDashboard({ data: allData, projectId, message = "", onReview, onNavigate, onDataChange, onSection, onAction, loading, error, onRetry, projectOptions, onProjectSelect, capabilities }) {
  const data = useMemo(() => selectProjectData(allData, projectId, { includeDrafts: Boolean(onSection) }), [allData, projectId, onSection]);
  const project = data.projects[0];
  const [mode, setMode] = useState(readMode);
  const [panel, setPanel] = useState("");
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("home");
  const [navOpen, setNavOpen] = useState(false);
  const [workspace, setWorkspace] = useState(null);
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState("");
  const view = useMemo(() => derive(data), [data]);
  const projectHistory = useProjectHistory(projectId, data.checklist, data.submissions, !onSection);
  const progressSeries = useMemo(() => onSection
    ? recordedProjectSeries(data.checklist, data.submissions, undefined, project?.startDate || project?.created_at) : projectHistory,
  [onSection, data.checklist, data.submissions, project?.startDate, project?.created_at, projectHistory]);
  const memberHistory = useMemberHistory(projectId, data, !onSection);

  useEffect(() => {
    setWorkspace(null);
  }, [projectId]);

  useEffect(() => {
    try {
      localStorage.setItem("nexus-mode", mode);
    } catch { /* storage is unavailable */ }
  }, [mode]);

  useEffect(() => {
    const close = (e) => {
      const outside = e.type === "pointerdown" && !e.target.closest?.("[data-popover]");
      if (e.key === "Escape" || outside) {
        setPanel("");
        setQuery("");
        if (e.key === "Escape") setNavOpen(false);
      }
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, []);

  const toggle = (name) => setPanel(panel === name ? "" : name);
  const nextMode = () => {
    const keys = Object.keys(MODES);
    setMode(keys[(keys.indexOf(mode) + 1) % keys.length]);
  };
  const go = (id) => {
    setWorkspace(null);
    setPanel("");
    setQuery("");
    setSection(id);
    setNavOpen(false);
    window.scrollTo({ top: 0 });
  };
  const openPhase = (phase) => {
    go("checklists");
    setWorkspace({ phaseId: phase.id });
  };
  const openPage = (label) => {
    if (onSection) {
      const targets = { Deadlines:"deadlines", Profile:"profile", Meetings:"meetings", Announcements:"announcements", Notifications:"notifications" };
      if (targets[label]) go(targets[label]);
      else { setPanel(""); setQuery(""); setNavOpen(false); }
      return;
    }
    if (onNavigate) { onNavigate(label); return; }
    setPanel("");
    setNavOpen(false);
    if (label === "Profile") { go("profile"); return; }
    onNavigate?.(label);
  };

  const text = query.trim().toLowerCase();
  const results = text ? [
    ...(projectOptions ?? view.projects).map((p) => [p.id, p.name, "Project", "home"]),
    ...view.phases.map((p) => [p.id, p.name, `Phase in ${p.project}`, "phases"]),
    ...view.members.map((m) => [m.id, m.name, "Team Member", "team"]),
    ...data.tasks.map((t) => [t.id, t.title, "Task", "tasks"]),
  ].filter((r) => r[1].toLowerCase().includes(text)).slice(0, 7) : [];

  const stats = [
    ["Received tasks", view.tasks.Received, "tasks", "var(--second)", "received", "received"],
    ["Assigned tasks", view.tasks.Delegated, "tasks", "var(--blue)", "assigned", "assigned"],
    ["Total tasks", data.tasks.length, "tasks", "var(--data)", "all", "tasks"],
    ["Team members", view.members.length, "team", "var(--good)", null, "team"],
  ];
  const next = view.deadlines[0];
  const announcement = data.announcements.at(-1);
  const sectionTitle = NAV.find(([id]) => id === section)?.[1] ?? MORE.find(([, id]) => id === section)?.[0]
    ?? ({ phases: "Project Phases", checklists: "Checklists" }[section] || section);

  if (!project && !onSection) return <p>Select an assigned project from the welcome page.</p>;

  return (
    <div className={`tl ${navOpen ? "nav-open" : ""}`} data-mode={mode}>
      <aside className="sidebar">
        <button type="button" className="sidebar-toggle" aria-label={navOpen ? "Collapse menu" : "Expand menu"}
          aria-expanded={navOpen} aria-controls="sidebar-navigation" onClick={() => setNavOpen(!navOpen)}>
          <Menu size={22} aria-hidden="true" /><span>Menu</span>
        </button>
        <nav id="sidebar-navigation" aria-label="Main navigation">
          {NAV.map(([id, label, Icon]) => (
            <button type="button" key={id} title={label} aria-label={label}
              aria-current={section === id ? "location" : undefined} onClick={() => { setNavOpen(false); go(id); }}>
              <Icon size={20} aria-hidden="true" /><span>{label}</span>
            </button>
          ))}
          <div className="sidebar-divider" />
          {MORE.map(([label, target, Icon]) => (
            <button type="button" key={label} title={label} aria-label={label}
              onClick={() => { setNavOpen(false); if (target) go(target); else openPage(label); }}>
              <Icon size={20} aria-hidden="true" /><span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>
      <header className="tl-header">
        <strong className="brand"><span className="tl-brand-logo"><NexusMark /></span>nexus.</strong>
        <div className="search" data-popover>
          <Search size={16} aria-hidden="true" />
          <input
            type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, phases, people" aria-label="Search the dashboard"
          />
          {text && (
            <div className="popover">
              {results.map(([id, name, kind, target]) => (
                <button type="button" key={`${kind}-${id}`} onClick={() => {
                  if(kind==="Project" && onProjectSelect) { onProjectSelect(id); setSection("home"); setQuery(""); }
                  else go(target);
                }}>{name}<small>{kind}</small></button>
              ))}
              {!results.length && <p className="muted">No matches.</p>}
            </div>
          )}
        </div>
        <button type="button" className="key" onClick={nextMode} aria-label={`Change theme. Current: ${MODES[mode]}`}>
          <Palette size={17} /><span className="wide-only">{MODES[mode]}</span>
        </button>
        <div className="menu" data-popover>
          <button
            type="button" className="key" onClick={() => toggle("alerts")}
            aria-expanded={panel === "alerts"} aria-label={`${view.unread} unread notifications`}
          >
            <Bell size={17} />{view.unread > 0 && <b>{view.unread}</b>}
          </button>
          {panel === "alerts" && (
            <div className="popover">
              {data.notifications.map((n) => (
                <p key={n.id} className={n.read ? "muted" : ""}>{n.title}</p>
              ))}
              {!data.notifications.length && <p className="muted">No notifications.</p>}
            </div>
          )}
        </div>
        <div className="menu" data-popover>
          <button
            type="button" className="key avatar" onClick={() => toggle("profile")}
            aria-expanded={panel === "profile"} aria-label="Profile menu"
          >
            {data.user.profileImage ? <img className="header-avatar" src={data.user.profileImage} alt="" /> : data.user.name.charAt(0)}
          </button>
          {panel === "profile" && (
            <div className="popover">
              <p><b>{data.user.name}</b><small>{data.user.email}</small></p>
              <button type="button" onClick={() => openPage("Profile")}>My profile</button>
            </div>
          )}
        </div>
      </header>

      <main>
        {onSection && message && <p className="muted" role="status">{message}</p>}
        {onSection && loading && <p className="muted" role="status">Loading workspace data…</p>}
        {onSection && error && <aside className="announcement-bar" role="alert">
          <div><b>Workspace data could not be loaded.</b><span>{error}</span></div>
          {/session has expired|log in again|login required|unauthorized/i.test(error) ?
            <a className="key" href="/login">Log in again</a> :
            <button type="button" className="key" onClick={onRetry}>Retry</button>}
        </aside>}
        {announcement && dismissedAnnouncement !== announcement.id && <aside className="announcement-bar" aria-label="Project announcement">
          <Megaphone size={18} aria-hidden="true" />
          <div><b>{announcement.title}</b><span>{announcement.body}</span></div>
          <button type="button" onClick={() => setDismissedAnnouncement(announcement.id)} aria-label="Dismiss announcement">×</button>
        </aside>}
        {section !== "home" && <SectionBanner title={sectionTitle} />}
        {section === "home" ? <>
        <Tilt as="section" id="tl-home" className="hero" strength={2}>
          <div className="hero-text">
            <h1>Welcome back, {data.user.name}</h1>
            <p className="project-context">{project ? `Project · ${project.name}` : "No project loaded"}</p>
            <p>
              {view.reviews.length} submissions to review, {view.tasks.Pending} tasks pending
              and {view.tasks.Overdue} overdue.
            </p>
            <button type="button" className="key primary" onClick={() => go("submissions")}>Review submissions</button>
          </div>
          <div className="stage">
            <div className="ring" aria-hidden="true" />
            <div className="ring two" aria-hidden="true" />
            <div className="plinth" aria-hidden="true" />
            <img src={girl} alt="" />
            <HeroDecor />
          </div>
        </Tilt>

        <section className="stats" aria-label="Overview">
          {stats.map(([label, value, target, color, taskType, art]) => (
            <button type="button" key={label} className="stat" style={{ "--c": color }} onClick={() => {
              go(target);
              if (taskType) setWorkspace({ taskType });
            }}>
              <span>{label}</span>
              <strong><CountUp value={value} /></strong>
              <TaskIllustration kind={art} />
            </button>
          ))}
        </section>

        <div className="grid">
          <section id="tl-project-process" className="card span2 project-process">
            <div className="project-process-heading">
              <div><h2>Overall project process</h2><p className="muted">{project?.name ?? "No project loaded"}</p></div>
              <strong>{view.checklist.value}%</strong>
            </div>
            <DailyProgressLine series={progressSeries} subject="Overall" unit="completed"
              caption="Daily cumulative checklist completion." recorded={Boolean(onSection)}
              emptyMessage={loading ? "Loading project data…" : error || (project ? "Add checklist work to see progress." : "Assign a project to this Team Lead to see progress.")} />
            {onSection && !project && !loading && <button type="button" className="key" onClick={onRetry}>Refresh projects</button>}
            <p className="muted">{view.checklist.done} of {view.checklist.total} checklist items submitted</p>
          </section>
          <section className="card">
            <h2>Checklist completion</h2>
            <CompletionChart {...view.checklist} />
          </section>

          <section id="tl-phases" className="card full">
            <div className="page-heading"><h2>Phase progress</h2>
              {onSection && <button type="button" className="key" onClick={() => go("phases")}>AI &amp; manual phases</button>}
            </div>
        <PhaseBoxes phases={onSection ? view.phases : approvedProjectPhases(view, projectId)} onOpen={openPhase}
          showEmpty={Boolean(onSection)} emptyMessage={project ? "Create a phase to see its cube here." : "Phase cubes appear when an assigned project is loaded."} />
          </section>

          <section id="tl-tasks" className="card span2">
            <h2>Tasks</h2>
            <TaskChart values={view.tasks} onOpen={() => go("tasks")} />
          </section>
          <Tilt id="tl-deadlines" className="card">
            <h2>Upcoming deadlines</h2>
            {next ? (
              <>
                <div className="countdown">
                  <strong><CountUp value={daysUntil(next.date)} /></strong>
                  <span>{daysUntil(next.date) === 1 ? "day" : "days"} left<small>{next.title}</small></span>
                </div>
                <ul className="list">
                  {view.deadlines.slice(1, 5).map((d) => (
                    <li key={d.id}>{d.title}<small>{showDate(d.date)}, {dayText(daysUntil(d.date)).toLowerCase()}</small></li>
                  ))}
                </ul>
              </>
            ) : <p className="muted">No upcoming deadlines.</p>}
          </Tilt>

          <section className="card full">
            <div className="page-heading"><h2>Team Members ({data.members.length})</h2>
              <button type="button" className="key" onClick={() => go("team")}>View team</button></div>
            <TeamPerformance data={data} memberHistory={memberHistory} />
          </section>
        </div>
        </> : <WorkspacePages key={`${projectId ?? "none"}-${section}`} page={section}
          data={["phases", "checklists"].includes(section) ? selectProjectData(allData, projectId, { includeDrafts: true }) : data} onDataChange={onDataChange}
          onReview={onReview} onGo={go} onNavigate={openPage} memberHistory={memberHistory} onAction={onAction} capabilities={capabilities}
          initialWorkspace={{ ...workspace, projectId, tab: section }} projectOptions={projectOptions}
          onProjectSelect={onProjectSelect} workspaceLoading={loading} workspaceError={error} onRetry={onRetry} />}
      </main>

      <div className={`toast ${message ? "show" : ""}`} role="status">{message}</div>
    </div>
  );
}
