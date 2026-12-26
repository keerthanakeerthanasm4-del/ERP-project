import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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
import "./Home.css";

const THEME_KEY = "nexus-tech-lead-theme";

const NAV_ITEMS = [
  { label: "Home", icon: House, path: "/tech-lead" },
  { label: "My Projects", icon: FolderKanban, path: "/tech-lead/projects" },
  { label: "Assign Tasks", icon: ClipboardCheck, path: "/tech-lead/assign-tasks" },
  { label: "My Profile", icon: UserRound, path: "/tech-lead/profile" },
];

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
      viewBox="0 0 180 180"
      role="img"
      aria-label="Nexus tree logo"
      fill="none"
      stroke="currentColor"
      strokeWidth="5.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M90 158V24 M90 69 55 35 M90 69 125 35 M90 91 30 91 M90 91 150 91 M90 112 48 145 M90 112 132 145 M90 42 90 12 M90 69 90 52 M55 35 44 24 M125 35 136 24 M30 91H15 M150 91h15 M48 145l-12 13 M132 145l12 13 M90 112c-1 23-22 27-22 44 M90 112c1 23 22 27 22 44" />

      {[
        [90, 12],
        [44, 24],
        [136, 24],
        [30, 91],
        [150, 91],
        [48, 145],
        [132, 145],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="7.5"
          fill="var(--tl-logo-hole)"
        />
      ))}
    </svg>
  );
}

function WelcomeArtwork() {
  return (
    <div className="tl-art" aria-hidden="true">
      <div className="tl-orbit tl-orbit-one" />
      <div className="tl-orbit tl-orbit-two" />

      <span className="tl-spark tl-spark-a">✦</span>
      <span className="tl-spark tl-spark-b">✧</span>

      <div className="tl-pencil-pot">
        <i />
        <i />
        <i />
      </div>

      <div className="tl-book tl-book-left">
        <span />
        <span />
        <span />
      </div>

      <div className="tl-book tl-book-top">
        <span />
        <span />
        <span />
      </div>

      <div className="tl-book tl-book-right">
        <span />
        <span />
        <span />
      </div>

      <div className="tl-laptop">
        <div className="tl-screen">
          <NexusMark />
          <b>
            nexus.<em>ERP</em>
          </b>
        </div>
        <div className="tl-base" />
      </div>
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
  userName,
  onNavigate,
  onLogout,
  onSwitchWelcome,
  onAssignTasks,
  onViewProjects,
  onViewDeadlines,
}) {
  const navigate = useNavigate();
  const user = readUser();

  const displayName =
    userName || user?.name || "Tech Lead";

  const [collapsed, setCollapsed] = useState(() =>
    window.matchMedia("(max-width: 850px)").matches
  );

  const [theme, setTheme] = useState(readTheme);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [noticeOpen, setNoticeOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Theme remains active in memory.
    }
  }, [theme]);

  useEffect(() => {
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
            headers: {
              Authorization: `Bearer ${auth}`,
            },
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

        setProjects(
          Array.isArray(data.projects) ? data.projects : []
        );

        setError("");
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err.message || "Unable to load dashboard data."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchDashboard();

    return () => controller.abort();
  }, []);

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
          ? [
              {
                id: `${project.project_id || project.projectId}-project`,
                title:
                  project.project_name ||
                  project.projectName,
                project:
                  project.project_name ||
                  project.projectName,
                date: project.deadline,
                priority: "Project",
              },
            ]
          : []),

        ...(project.phases || []).map((phase) => ({
          id: phase.phase_id || phase.phaseId,
          title: phase.phase_name || phase.phaseName,
          project:
            project.project_name ||
            project.projectName,
          date: phase.deadline,
          priority: "Phase",
        })),
      ])
      .filter((item) => item.date)
      .sort(
        (a, b) =>
          new Date(a.date) - new Date(b.date)
      )
      .slice(0, 4);
  }, [projects]);

  function go(label, path) {
    setNoticeOpen(false);

    onNavigate?.(label);

    if (label === "Log Out") {
      onLogout?.();
      return;
    }

    if (path) {
      navigate(path);
    }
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
      className={`tl-dashboard ${
        collapsed ? "tl-collapsed" : ""
      }`}
      data-theme={theme}
    >
      <aside className="tl-sidebar">
        <div className="tl-brand">
          <button
            className="tl-menu-button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={
              collapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
            }
          >
            <Menu size={23} />
          </button>

          {!collapsed && (
            <div className="tl-brand-lockup">
              <NexusMark />

              <div>
                <strong>
                  nexus.<em>ERP</em>
                </strong>
                <small>TECH LEAD PORTAL</small>
              </div>
            </div>
          )}
        </div>

        <nav
          className="tl-nav"
          aria-label="Tech Lead navigation"
        >
          {NAV_ITEMS.map(
            ({ label, icon: Icon, path }) => (
              <button
                key={label}
                className={
                  label === "Home" ? "tl-active" : ""
                }
                onClick={() => go(label, path)}
                title={collapsed ? label : undefined}
                aria-current={
                  label === "Home" ? "page" : undefined
                }
              >
                <Icon size={22} />

                {!collapsed && <span>{label}</span>}
              </button>
            )
          )}
        </nav>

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
          <div className="tl-topbar-spacer" />

          <div className="tl-top-actions">
            <div className="tl-notice-wrap">
              <button
                className="tl-round-button"
                aria-label="Notifications"
                onClick={() =>
                  setNoticeOpen((value) => !value)
                }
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
                  value === "midnight"
                    ? "silver"
                    : "midnight"
                )
              }
              aria-label={`Switch to ${
                theme === "midnight"
                  ? "Ice Silver sun"
                  : "Midnight moon"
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

            <button
              className="tl-user-chip"
              onClick={() =>
                go("My Profile", "/tech-lead/profile")
              }
            >
              <span className="tl-user-avatar">
                <UserRound size={18} />
              </span>

              <b>{displayName}</b>
              <ChevronDown size={15} />
            </button>
          </div>
        </header>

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
              onSwitchWelcome
                ? onSwitchWelcome()
                : navigate("/")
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
              Oversee projects, manage deadlines and monitor
              team progress.
            </p>
          </div>

          <WelcomeArtwork />
        </section>

        <section
          className="tl-stats"
          aria-label="Dashboard overview"
        >
          <article className="tl-stat tl-stat-projects">
            <span className="tl-stat-icon">
              <FolderKanban size={30} />
            </span>

            <div>
              <small>Total Projects</small>
              <strong>
                {loading ? "—" : totals.projects}
              </strong>
            </div>
          </article>

          <article className="tl-stat tl-stat-members">
            <span className="tl-stat-icon">
              <Users size={31} />
            </span>

            <div>
              <small>Total Team Members</small>
              <strong>
                {loading ? "—" : totals.members}
              </strong>
            </div>
          </article>

          <article className="tl-stat tl-stat-leads">
            <span className="tl-stat-icon">
              <UserCog size={30} />
            </span>

            <div>
              <small>Total Team Leads</small>
              <strong>
                {loading ? "—" : totals.leads}
              </strong>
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
                    key={
                      project.project_id ||
                      project.projectId ||
                      i
                    }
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
                        {project.project_id ||
                          project.projectId ||
                          "Project"}
                      </p>

                      <small>
                        <CalendarDays size={13} />
                        Deadline: {dateLabel(project.deadline)}
                      </small>
                    </div>

                    <span className="tl-status">
                      {String(
                        project.status || "Active"
                      ).replaceAll("_", " ")}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FolderKanban}
                title="No project information yet"
                message={
                  error ||
                  "Your assigned projects will appear here."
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
                  <article
                    className="tl-deadline-item"
                    key={item.id}
                  >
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
      </main>
    </div>
  );
}