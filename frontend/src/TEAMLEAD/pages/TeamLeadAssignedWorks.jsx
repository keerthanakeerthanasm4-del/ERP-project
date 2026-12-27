
import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import "../styles/TeamLeadAssignedWorks.css";

const themes = [
  {
    id: "midnight",
    name: "Midnight Lumen",
    subtitle: "Moon",
    icon: "☾",
  },
  {
    id: "ice-silver",
    name: "Ice Silver",
    subtitle: "Marigold",
    icon: "☼",
  },
];

const workStats = [
  {
    icon: "▤",
    label: "Total Assigned",
    value: "0",
    note: "All assigned works",
  },
  {
    icon: "◷",
    label: "In Progress",
    value: "0",
    note: "Currently working",
  },
  {
    icon: "◌",
    label: "Pending",
    value: "0",
    note: "Awaiting action",
  },
  {
    icon: "✓",
    label: "Completed",
    value: "0",
    note: "Successfully finished",
  },
];

function TeamLeadAssignedWorks() {
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("teamLeadTheme");

    return themes.some((item) => item.id === savedTheme)
      ? savedTheme
      : "midnight";
  });

  const [themeOpen, setThemeOpen] = useState(false);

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
    user?.name ||
    user?.fullName ||
    user?.username ||
    "Team Lead";

  useEffect(() => {
    document.documentElement.setAttribute("data-tl-theme", theme);
    localStorage.setItem("teamLeadTheme", theme);
  }, [theme]);

  useEffect(() => {
    const elements = document.querySelectorAll(".aw-reveal");

    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => {
        element.classList.add("aw-visible");
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("aw-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    elements.forEach((element) => observer.observe(element));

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

  return (
    <div className="aw-app">
      {/* SIDEBAR */}
      <aside className="aw-sidebar">
        {/* BRAND - LOGO SYMBOL REMOVED */}
        <div className="aw-brand">
          <div>
            <strong>NEXUS.</strong>
            <small>ERP</small>
          </div>
        </div>

        <div className="aw-workspace">
          <span>▱</span>

          <div>
            <strong>Team Workspace</strong>
            <small>Engineering</small>
          </div>
        </div>

        <p className="aw-side-label">WORKSPACE</p>

        <nav className="aw-navigation">
          <NavLink to="/team-lead/dashboard" end>
            <span>▦</span>
            Dashboard
          </NavLink>

          <NavLink to="/team-lead/profile">
            <span>♙</span>
            My Profile
          </NavLink>

          <NavLink to="/team-lead/meetings">
            <span>▣</span>
            Meetings
          </NavLink>

          <NavLink to="/team-lead/tasks">
            <span>☑</span>
            Tasks
          </NavLink>

          <NavLink to="/team-lead/assigned-works">
            <span>▤</span>
            Assigned Work
          </NavLink>
        </nav>

        <button
          className="aw-logout"
          type="button"
          onClick={logout}
        >
          ↪ Logout
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="aw-main">
        {/* TOPBAR */}
        <header className="aw-topbar">
          <div className="aw-top-actions">
            {/* THEME SELECTOR */}
            <div className="aw-theme-wrapper">
              <button
                className="aw-theme-button"
                type="button"
                onClick={() => setThemeOpen(!themeOpen)}
                aria-expanded={themeOpen}
              >
                <span>
                  {themes.find((item) => item.id === theme)?.icon}
                </span>

                {themes.find((item) => item.id === theme)?.name}

                <span>⌄</span>
              </button>

              {themeOpen && (
                <div className="aw-theme-menu">
                  <p className="aw-theme-heading">APPEARANCE</p>

                  {themes.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`aw-theme-option ${
                        theme === item.id ? "selected" : ""
                      }`}
                      onClick={() => {
                        setTheme(item.id);
                        setThemeOpen(false);
                      }}
                    >
                      <span className="aw-theme-icon">
                        {item.icon}
                      </span>

                      <span className="aw-theme-name">
                        <strong>{item.name}</strong>
                        <small>{item.subtitle}</small>
                      </span>

                      <span className={`aw-theme-preview ${item.id}`}>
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

            {/* USER PROFILE */}
            <div className="aw-top-user">
              <span>
                {userName.charAt(0).toUpperCase()}
              </span>

              <div>
                <strong>{userName}</strong>
                <small>Team Lead</small>
              </div>
            </div>
          </div>
        </header>

        {/* HERO SECTION */}
        <section className="aw-hero aw-reveal">
          <div className="aw-hero-grid" />

          <div className="aw-hero-decoration">
            <img
              src="/images/student-working.png"
              alt="3D student sitting in front of a computer"
              className="aw-student-image"
              onError={(e) => {
                e.currentTarget.style.display = "none";
                console.error(
                  "Student image not found. Check public/images/student-working.png"
                );
              }}
            />
          </div>

          <div className="aw-hero-content">
            <span className="aw-hero-label">
              ✧ TEAM LEAD WORKSPACE
            </span>

            <h1>
              Assigned <span>Works</span>
            </h1>

            <p>
              Review work received from your Technical Lead,
              monitor progress, and keep every assignment
              on track.
            </p>

            <div className="aw-date">
              ▣ &nbsp; {currentDate}
            </div>
          </div>
        </section>

        {/* WORK STATISTICS */}
        <section className="aw-stats-grid aw-reveal">
          {workStats.map((item, index) => (
            <article
              className="aw-stat-card"
              key={item.label}
              style={{
                "--delay": `${index * 100}ms`,
              }}
            >
              <div className="aw-stat-top">
                <span className={`aw-stat-icon icon-${index}`}>
                  {item.icon}
                </span>

                <span className="aw-stat-arrow">↗</span>
              </div>

              <p>{item.label}</p>
              <h2>{item.value}</h2>
              <small>{item.note}</small>
            </article>
          ))}
        </section>

        {/* ASSIGNED WORK SECTION */}
        <section className="aw-panel aw-reveal">
          <div className="aw-panel-heading">
            <div>
              <span className="aw-section-label">
                WORK MANAGEMENT
              </span>

              <h2>My Assigned Works</h2>

              <p>
                All work assigned to you by your Technical Lead
              </p>
            </div>

            <span className="aw-total-badge">0 Works</span>
          </div>

          <div className="aw-empty-state">
            <div className="aw-empty-icon">
              <span>▤</span>
              <i>✦</i>
            </div>

            <span className="aw-empty-tag">ALL CLEAR</span>

            <h3>No Assigned Works Yet</h3>

            <p>
              You currently have no work assignments.
              Once your Technical Lead assigns work,
              the details will appear here.
            </p>

            <div className="aw-empty-info">
              <span>✓</span>
              Waiting for your next assignment
            </div>
          </div>
        </section>

        {/* WORKFLOW */}
        <section className="aw-workflow aw-reveal">
          <div className="aw-workflow-heading">
            <div>
              <span className="aw-section-label">
                HOW IT WORKS
              </span>

              <h2>Assignment Workflow</h2>

              <p>
                Follow the process to manage assigned work.
              </p>
            </div>
          </div>

          <div className="aw-workflow-steps">
            <div className="aw-step">
              <span className="aw-step-number">01</span>
              <div className="aw-step-icon">↗</div>
              <strong>Work Assigned</strong>
              <small>Technical Lead sends work</small>
            </div>

            <div className="aw-step-line" />

            <div className="aw-step">
              <span className="aw-step-number">02</span>
              <div className="aw-step-icon">▤</div>
              <strong>Review Details</strong>
              <small>Understand the requirements</small>
            </div>

            <div className="aw-step-line" />

            <div className="aw-step">
              <span className="aw-step-number">03</span>
              <div className="aw-step-icon">◷</div>
              <strong>Update Progress</strong>
              <small>Share work progress</small>
            </div>

            <div className="aw-step-line" />

            <div className="aw-step">
              <span className="aw-step-number">04</span>
              <div className="aw-step-icon">✓</div>
              <strong>Complete Work</strong>
              <small>Notify Technical Lead</small>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="aw-footer">
          NEXUS ERP · Team Lead Workspace
        </footer>
      </main>
    </div>
  );
}

export default TeamLeadAssignedWorks;
