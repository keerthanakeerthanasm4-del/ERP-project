
import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import "../styles/TeamLeadDashboard.css";

const themes = [
  { id: "midnight", name: "Midnight Lumen", subtitle: "Moon", icon: "☾" },
  { id: "ice-silver", name: "Ice Silver", subtitle: "Marigold", icon: "☼" },
];

const activities = [
  { icon: "✓", title: "Task completed", detail: "Database design completed", time: "10 minutes ago" },
  { icon: "↗", title: "Progress updated", detail: "Frontend development updated", time: "1 hour ago" },
  { icon: "＋", title: "New task assigned", detail: "API integration assigned", time: "2 hours ago" },
];

const projects = [
  { name: "Nexus Core", description: "Platform engineering", progress: 78 },
  { name: "Atlas Portal", description: "Client experience", progress: 64 },
  { name: "Pulse Analytics", description: "Data & intelligence", progress: 91 },
];

const stats = [
  { icon: "♙", label: "Total Team Members", value: "08", note: "Across engineering" },
  { icon: "▱", label: "Active Projects", value: "03", note: "In delivery" },
  { icon: "◷", label: "Pending Tasks", value: "03", note: "1 overdue" },
  { icon: "✓", label: "Completed Tasks", value: "08", note: "50% of all tasks" },
  { icon: "▦", label: "Upcoming Meetings", value: "03", note: "1 scheduled today" },
];

function TeamLeadDashboard() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("teamLeadTheme");
      return themes.some((item) => item.id === saved) ? saved : "midnight";
    } catch {
      return "midnight";
    }
  });

  const [themeOpen, setThemeOpen] = useState(false);
  const [period, setPeriod] = useState("Last 7 days");

  const user = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("user") ||
        sessionStorage.getItem("user") ||
        "null"
      );
    } catch {
      return null;
    }
  })();

  const userName =
    user?.name || user?.fullName || user?.username || "Team Lead";

  useEffect(() => {
    document.documentElement.setAttribute("data-tl-theme", theme);

    try {
      localStorage.setItem("teamLeadTheme", theme);
    } catch {
      // Local storage may be unavailable.
    }
  }, [theme]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("teamLeadTheme");

      if (
        saved === "blush-blue" ||
        (saved && !themes.some((item) => item.id === saved))
      ) {
        setTheme("midnight");
      }
    } catch {
      setTheme("midnight");
    }
  }, []);

  useEffect(() => {
    const elements = document.querySelectorAll(".tl-reveal");

    if (!("IntersectionObserver" in window)) {
      elements.forEach((el) => el.classList.add("tl-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("tl-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    window.location.href = "/login";
  };

  const currentDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const selectedTheme = themes.find((item) => item.id === theme);

  return (
    <div className="tl-app">

      {/* SIDEBAR */}
      <aside className="tl-sidebar">

        <div className="tl-brand">
          <div className="tl-brand-text">
            <strong>NEXUS.</strong>
            <small>ERP</small>
          </div>
        </div>

        <div className="tl-workspace">
          <span className="tl-workspace-icon">▱</span>
          <div>
            <strong>Team Workspace</strong>
            <small>Engineering</small>
          </div>
        </div>

        <p className="tl-side-label">WORKSPACE</p>

        <nav className="tl-navigation">
          <NavLink to="/team-lead/dashboard" end>
            <span>▦</span> Dashboard
          </NavLink>

          <NavLink to="/team-lead/profile">
            <span>♙</span> My Profile
          </NavLink>

          <NavLink to="/team-lead/meetings">
            <span>▣</span> Meetings
          </NavLink>

          <NavLink to="/team-lead/tasks">
            <span>☑</span> Tasks
          </NavLink>

          <NavLink to="/team-lead/assigned-works">
            <span>▤</span> Assigned Work
          </NavLink>
        </nav>

        <button className="tl-logout" onClick={logout} type="button">
          ↪ Logout
        </button>

      </aside>

      {/* MAIN AREA */}
      <main className="tl-main">

        {/* TOPBAR */}
        <header className="tl-topbar">

          <div className="tl-top-actions">

            <div className="tl-theme-wrapper">

              <button
                className="tl-theme-button"
                onClick={() => setThemeOpen((open) => !open)}
                aria-expanded={themeOpen}
                type="button"
              >
                <span>{selectedTheme?.icon}</span>
                {selectedTheme?.name}
                <span>⌄</span>
              </button>

              {themeOpen && (
                <div className="tl-theme-menu">

                  <p className="tl-theme-heading">APPEARANCE</p>

                  {themes.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`tl-theme-option ${
                        theme === item.id ? "selected" : ""
                      }`}
                      onClick={() => {
                        setTheme(item.id);
                        setThemeOpen(false);
                      }}
                    >
                      <span className="tl-theme-icon">
                        {item.icon}
                      </span>

                      <span className="tl-theme-name">
                        <strong>{item.name}</strong>
                        <small>{item.subtitle}</small>
                      </span>

                      <span className={`tl-theme-preview ${item.id}`}>
                        <i />
                        <i />
                        <i />
                      </span>

                      {theme === item.id && <span>✓</span>}
                    </button>
                  ))}

                </div>
              )}

            </div>

            <div className="tl-top-user">
              <span className="tl-user-avatar">
                {userName.charAt(0).toUpperCase()}
              </span>

              <div>
                <strong>{userName}</strong>
                <small>Team Lead</small>
              </div>
            </div>

          </div>

        </header>

        {/* WELCOME HERO */}
        <section className="tl-hero tl-reveal">

          <div className="tl-hero-grid" />
          <div className="tl-hero-stars">✦　·　✧　 ✦</div>

          <div className="tl-hero-content">

            <span className="tl-hero-label">
              ✧ TEAM LEAD DASHBOARD
            </span>

            <h1>
              Welcome Back, <span>Team Lead!</span>
            </h1>

            <p>
              Stay ahead of the day. Align your team, track progress,
              and turn plans into impact.
            </p>

            <div className="tl-hero-date">
              ▣　{currentDate}
            </div>

          </div>

          {/* ANIMATED TRANSPARENT PNG AVATAR */}
          <div className="tl-hero-art">

            <div className="tl-character-glow" />

            <div className="tl-character-orbit">
              <span className="tl-orbit-dot dot-one" />
              <span className="tl-orbit-dot dot-two" />
              <span className="tl-orbit-dot dot-three" />

              <img
                src="/images/Transparent%20PNG.png"
                alt="3D Team Lead character"
                className="tl-hero-character"
                loading="eager"
                decoding="async"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                  console.error(
                    "Avatar image not found. Check frontend/public/images/Transparent PNG.png"
                  );
                }}
              />

            </div>

            <span className="tl-character-caption">
              ✦ Learning & Building
            </span>

          </div>

        </section>

        {/* STATISTICS */}
        <section className="tl-stats-grid tl-reveal">

          {stats.map((item, index) => (
            <article
              className="tl-stat-card"
              key={item.label}
              style={{ "--delay": `${index * 100}ms` }}
            >
              <div className="tl-stat-header">
                <span className={`tl-stat-icon icon-${index}`}>
                  {item.icon}
                </span>
                <span className="tl-stat-arrow">↗</span>
              </div>

              <p>{item.label}</p>
              <h2>{item.value}</h2>

              <small className={`tl-stat-note note-${index}`}>
                {item.note}
              </small>
            </article>
          ))}

        </section>

        {/* ANALYTICS */}
        <section className="tl-analytics-grid tl-reveal">

          <div className="tl-panel tl-chart-panel">

            <div className="tl-panel-heading">

              <div>
                <h2>Task Completion Analytics</h2>
                <p>Cumulative completions and due tasks</p>
              </div>

              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
              >
                <option>Last 7 days</option>
                <option>Last 30 days</option>
                <option>Last 90 days</option>
              </select>

            </div>

            <div className="tl-chart-legend">
              <span>
                <i className="legend-completed" />
                Completed
              </span>

              <span>
                <i className="legend-due" />
                Due tasks
              </span>
            </div>

            <div className="tl-line-chart">

              <svg
                viewBox="0 0 650 160"
                preserveAspectRatio="none"
                role="img"
                aria-label="Task completion chart"
              >

                <defs>
                  <linearGradient id="tlArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity=".28" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {[25, 60, 95, 130].map((y) => (
                  <line
                    key={y}
                    x1="35"
                    y1={y}
                    x2="640"
                    y2={y}
                    className="tl-chart-gridline"
                  />
                ))}

                <path
                  className="tl-chart-area"
                  d="M35 105 L135 96 L235 98 L335 80 L435 73 L535 62 L640 62 L640 130 L35 130 Z"
                />

                <path
                  className="tl-chart-line"
                  d="M35 105 L135 96 L235 98 L335 80 L435 73 L535 62 L640 62"
                />

                <path
                  className="tl-chart-due"
                  d="M35 105 L135 96 L235 98 L335 80 L435 73 L535 54 L640 54"
                />

                {[
                  [35, 105],
                  [135, 96],
                  [235, 98],
                  [335, 80],
                  [435, 73],
                  [535, 62],
                  [640, 62],
                ].map(([x, y], index) => (
                  <circle
                    key={index}
                    cx={x}
                    cy={y}
                    r="3.5"
                    className="tl-chart-point"
                  />
                ))}

              </svg>

              <div className="tl-chart-days">
                {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>

            </div>

          </div>

          {/* PROJECT PROGRESS */}
          <div className="tl-panel tl-project-panel">

            <div className="tl-panel-heading">

              <div>
                <h2>Project Progress Overview</h2>
                <p>Delivery status across active projects</p>
              </div>

              <NavLink to="/team-lead/assigned-works">
                View all →
              </NavLink>

            </div>

            <div className="tl-project-circles">

              {projects.map((project, index) => (
                <div className="tl-project-circle-card" key={project.name}>

                  <div
                    className={`tl-progress-ring ring-${index}`}
                    style={{ "--percent": `${project.progress * 3.6}deg` }}
                  >
                    <div>
                      <strong>{project.progress}%</strong>
                    </div>
                  </div>

                  <strong>{project.name}</strong>
                  <small>{project.description}</small>

                </div>
              ))}

            </div>

          </div>

        </section>

        {/* ACTIVITIES AND MEETINGS */}
        <section className="tl-lower-grid tl-reveal">

          <div className="tl-panel">

            <div className="tl-panel-heading">
              <div>
                <h2>⌁ Recent Activities</h2>
                <p>Latest updates across your workspace</p>
              </div>
            </div>

            <div className="tl-activity-list">

              {activities.map((item) => (
                <div className="tl-activity" key={item.title}>

                  <span className="tl-activity-icon">
                    {item.icon}
                  </span>

                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                    <small>{item.time}</small>
                  </div>

                </div>
              ))}

            </div>

          </div>

          <div className="tl-panel">

            <div className="tl-panel-heading">

              <div>
                <h2>▣ Upcoming Meetings</h2>
                <p>Your team's upcoming schedule</p>
              </div>

              <NavLink to="/team-lead/meetings">
                View calendar →
              </NavLink>

            </div>

            <div className="tl-meeting-placeholder">

              <span>▣</span>
              <strong>Meeting schedule</strong>

              <p>Your upcoming meetings will appear here.</p>

              <NavLink to="/team-lead/meetings">
                Manage Meetings →
              </NavLink>

            </div>

          </div>

        </section>

        {/* FOOTER */}
        <footer className="tl-footer">
          NEXUS ERP · Team Lead Workspace
        </footer>

      </main>

    </div>
  );
}

export default TeamLeadDashboard;
