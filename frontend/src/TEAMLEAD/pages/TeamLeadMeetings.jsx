
import React, { useEffect, useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import "../styles/TeamLeadDashboard.css";
import "../styles/TeamLeadMeetings.css";

// THEMES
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

const emptyForm = {
  title: "",
  participant: "",
  date: "",
  time: "",
  agenda: "",
};

function TeamLeadMeetings() {
  // THEME SELECTION
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("teamLeadTheme");
    return savedTheme === "ice-silver" ? "ice-silver" : "midnight";
  });

  const [themeOpen, setThemeOpen] = useState(false);

  // MEETING STATES
  const [activeTab, setActiveTab] = useState("upcoming");
  const [showForm, setShowForm] = useState(false);
  const [meetings, setMeetings] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState("");

  // LOGGED-IN USER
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

  // APPLY SELECTED THEME
  useEffect(() => {
    document.documentElement.setAttribute("data-tl-theme", theme);
    localStorage.setItem("teamLeadTheme", theme);
  }, [theme]);

  // SCROLL REVEAL ANIMATIONS
  useEffect(() => {
    const elements = document.querySelectorAll(".tlm-reveal");

    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => {
        element.classList.add("tl-visible");
      });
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
      { threshold: 0.1 }
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  // LOGOUT
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    window.location.href = "/login";
  };

  // TODAY'S DATE
  const today = new Date().toLocaleDateString("en-CA");

  // UPCOMING MEETINGS
  const upcomingMeetings = useMemo(() => {
    return meetings
      .filter((meeting) => meeting.date >= today)
      .sort((a, b) =>
        `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)
      );
  }, [meetings, today]);

  // COMPLETED MEETINGS
  const completedMeetings = useMemo(() => {
    return meetings
      .filter((meeting) => meeting.date < today)
      .sort((a, b) =>
        `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
      );
  }, [meetings, today]);

  // UPDATE FORM
  const updateForm = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // SCHEDULE MEETING
  const scheduleMeeting = (e) => {
    e.preventDefault();

    if (form.date < today) {
      setMessage("Please select today or a future date.");
      return;
    }

    const newMeeting = {
      ...form,
      id: Date.now(),
      createdAt: new Date().toISOString(),
    };

    setMeetings((previous) => [...previous, newMeeting]);

    setForm(emptyForm);
    setShowForm(false);
    setActiveTab("upcoming");
    setMessage("Meeting scheduled successfully!");

    window.setTimeout(() => {
      setMessage("");
    }, 3000);
  };

  // DISPLAY MEETINGS
  const displayedMeetings =
    activeTab === "upcoming"
      ? upcomingMeetings
      : completedMeetings;

  // MEETING STATISTICS
  const stats = [
    {
      icon: "▣",
      label: "Total Meetings",
      value: meetings.length,
      note: "Scheduled by you",
    },
    {
      icon: "◷",
      label: "Upcoming",
      value: upcomingMeetings.length,
      note: "Meetings to attend",
    },
    {
      icon: "✉",
      label: "Meeting Requests",
      value: 0,
      note: "Awaiting your response",
    },
    {
      icon: "✓",
      label: "Completed",
      value: completedMeetings.length,
      note: "Past meetings",
    },
  ];

  return (
    <div className="tl-app">

      {/* SIDEBAR - SAME NAVIGATION AS DASHBOARD */}
      {/* NEXUS LOGO REMOVED */}

      <aside className="tl-sidebar">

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
          className="tl-logout"
          type="button"
          onClick={logout}
        >
          ↪ Logout
        </button>

      </aside>

      {/* MAIN AREA */}
      <main className="tl-main">

        {/* TOPBAR */}
        <header className="tl-topbar">

          <div className="tl-top-actions">

            {/* THEME SELECTOR */}
            <div className="tl-theme-wrapper">

              <button
                type="button"
                className="tl-theme-button"
                onClick={() => setThemeOpen((previous) => !previous)}
                aria-expanded={themeOpen}
              >
                <span>
                  {themes.find((t) => t.id === theme)?.icon}
                </span>

                {themes.find((t) => t.id === theme)?.name}

                <span>⌄</span>
              </button>

              {themeOpen && (
                <div className="tl-theme-menu">

                  <p className="tl-theme-heading">
                    APPEARANCE
                  </p>

                  {themes.map((item) => (

                    <button
                      type="button"
                      key={item.id}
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

            {/* USER PROFILE */}
            <div className="tl-top-user">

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

        {/* MEETINGS HERO */}
        <section className="tlm-hero tlm-reveal">

          <div className="tlm-hero-grid" />

          <div className="tlm-hero-content">

            <span className="tlm-eyebrow">
              ✧ TEAM LEAD WORKSPACE
            </span>

            <h1>Meetings</h1>

            <p>
              Manage meeting requests, schedule meetings and stay
              connected with your project team.
            </p>

          </div>

          <button
            type="button"
            className="tlm-schedule-button"
            onClick={() => {
              setMessage("");
              setShowForm(true);
            }}
          >
            ＋ Schedule Meeting
          </button>

        </section>

        {/* SUCCESS / ERROR MESSAGE */}
        {message && (
          <div className="tlm-message" role="status">
            ✓ {message}
          </div>
        )}

        {/* STATISTICS */}
        <section className="tlm-stats tlm-reveal">

          {stats.map((item, index) => (

            <article
              className="tlm-stat-card"
              key={item.label}
              style={{ "--delay": `${index * 100}ms` }}
            >

              <div className="tlm-stat-icon">
                {item.icon}
              </div>

              <div className="tlm-stat-info">
                <p>{item.label}</p>
                <h2>{item.value}</h2>
                <small>{item.note}</small>
              </div>

            </article>

          ))}

        </section>

        {/* MEETING REQUESTS */}
        <section className="tlm-panel tlm-requests tlm-reveal">

          <div className="tlm-section-heading">

            <div>
              <h2>Meeting Requests</h2>
              <p>
                Requests received from HOD and Technical Lead
              </p>
            </div>

            <span className="tlm-pending">
              0 Pending
            </span>

          </div>

          <div className="tlm-empty-state">

            <div className="tlm-empty-icon">✉</div>

            <h3>No Meeting Requests</h3>

            <p>
              Meeting requests from HOD and Technical Lead
              will appear here.
            </p>

          </div>

        </section>

        {/* MY MEETINGS */}
        <section className="tlm-panel tlm-my-meetings tlm-reveal">

          <div className="tlm-section-heading">

            <div>
              <h2>My Meetings</h2>
              <p>
                View and manage your scheduled meetings
              </p>
            </div>

            <span className="tlm-count">
              {meetings.length} Total
            </span>

          </div>

          {/* MEETING TABS */}
          <div className="tlm-tabs">

            <button
              type="button"
              className={activeTab === "upcoming" ? "active" : ""}
              onClick={() => setActiveTab("upcoming")}
            >
              Upcoming ({upcomingMeetings.length})
            </button>

            <button
              type="button"
              className={activeTab === "history" ? "active" : ""}
              onClick={() => setActiveTab("history")}
            >
              Meeting History ({completedMeetings.length})
            </button>

          </div>

          {/* EMPTY STATE */}
          {displayedMeetings.length === 0 ? (

            <div className="tlm-empty-state tlm-meetings-empty">

              <div className="tlm-empty-icon">▣</div>

              <h3>
                {activeTab === "upcoming"
                  ? "No Upcoming Meetings"
                  : "No Meeting History"}
              </h3>

              <p>
                {activeTab === "upcoming"
                  ? "Your scheduled meetings will appear here."
                  : "Your completed meetings will appear here."}
              </p>

              {activeTab === "upcoming" && (

                <button
                  type="button"
                  className="tlm-text-button"
                  onClick={() => {
                    setMessage("");
                    setShowForm(true);
                  }}
                >
                  ＋ Schedule your first meeting
                </button>

              )}

            </div>

          ) : (

            <div className="tlm-meeting-list">

              {displayedMeetings.map((meeting) => (

                <article
                  className="tlm-meeting-card"
                  key={meeting.id}
                >

                  <div className="tlm-date-box">

                    <strong>
                      {new Date(`${meeting.date}T00:00:00`)
                        .toLocaleDateString("en-US", {
                          day: "2-digit",
                        })}
                    </strong>

                    <span>
                      {new Date(`${meeting.date}T00:00:00`)
                        .toLocaleDateString("en-US", {
                          month: "short",
                        })}
                    </span>

                  </div>

                  <div className="tlm-meeting-details">

                    <h3>{meeting.title}</h3>

                    <p>
                      ♙ {meeting.participant}
                    </p>

                    <p>
                      ◷ {meeting.time}
                      &nbsp; · &nbsp;
                      {meeting.agenda || "No agenda provided"}
                    </p>

                  </div>

                  <span className="tlm-meeting-status">
                    {activeTab === "upcoming"
                      ? "Upcoming"
                      : "Completed"}
                  </span>

                </article>

              ))}

            </div>

          )}

        </section>

        {/* FOOTER */}
        <footer className="tl-footer">
          NEXUS ERP · Team Lead Workspace
        </footer>

      </main>

      {/* SCHEDULE MEETING MODAL */}
      {showForm && (

        <div
          className="tlm-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowForm(false);
            }
          }}
        >

          <div
            className="tlm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tlm-modal-title"
          >

            <div className="tlm-modal-heading">

              <div>
                <span>✧ MEETING MANAGEMENT</span>

                <h2 id="tlm-modal-title">
                  Schedule a Meeting
                </h2>

                <p>
                  Enter the details to schedule a new meeting.
                </p>
              </div>

              <button
                type="button"
                className="tlm-close"
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                ×
              </button>

            </div>

            <form onSubmit={scheduleMeeting}>

              <label>
                Meeting Title *

                <input
                  name="title"
                  value={form.title}
                  onChange={updateForm}
                  placeholder="Enter meeting title"
                  required
                />
              </label>

              <label>
                Participant *

                <input
                  name="participant"
                  value={form.participant}
                  onChange={updateForm}
                  placeholder="Enter participant name or role"
                  required
                />
              </label>

              <div className="tlm-form-row">

                <label>
                  Date *

                  <input
                    type="date"
                    name="date"
                    min={today}
                    value={form.date}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Time *

                  <input
                    type="time"
                    name="time"
                    value={form.time}
                    onChange={updateForm}
                    required
                  />
                </label>

              </div>

              <label>
                Agenda

                <textarea
                  name="agenda"
                  value={form.agenda}
                  onChange={updateForm}
                  placeholder="Describe the meeting agenda..."
                  rows="4"
                />
              </label>

              <div className="tlm-modal-actions">

                <button
                  type="button"
                  className="tlm-cancel-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="tlm-submit-button"
                >
                  ✓ Schedule Meeting
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}

export default TeamLeadMeetings;
