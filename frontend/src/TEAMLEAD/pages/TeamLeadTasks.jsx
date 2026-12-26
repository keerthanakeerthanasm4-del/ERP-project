
import React, { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import "../styles/TeamLeadTasks.css";

const initialTasks = [
  {
    id: 1,
    title: "Database Design",
    description: "Design and implement the database structure.",
    project: "Nexus Core",
    member: "Manasi S",
    priority: "High",
    deadline: "2026-12-28",
    status: "In Progress",
  },
  {
    id: 2,
    title: "Frontend Development",
    description: "Develop the dashboard interface.",
    project: "Nexus Core",
    member: "Moulya T M",
    priority: "Medium",
    deadline: "2026-12-30",
    status: "To Do",
  },
  {
    id: 3,
    title: "API Integration",
    description: "Connect frontend components with backend APIs.",
    project: "Atlas Portal",
    member: "Nithya",
    priority: "High",
    deadline: "2026-12-26",
    status: "Review",
  },
  {
    id: 4,
    title: "Testing",
    description: "Test the completed application modules.",
    project: "Pulse Analytics",
    member: "Manasi S",
    priority: "Low",
    deadline: "2027-01-02",
    status: "Completed",
  },
];

const members = ["Nithya", "Manasi S", "Moulya T M"];

const emptyTask = {
  title: "",
  description: "",
  project: "",
  member: "",
  priority: "Medium",
  deadline: "",
  status: "To Do",
};

function TeamLeadTasks() {
  const [tasks, setTasks] = useState(initialTasks);

  const [theme, setTheme] = useState(() => {
    const savedTheme =
      localStorage.getItem("teamLeadTheme") ||
      localStorage.getItem("tl-theme");

    return savedTheme === "silver" ||
      savedTheme === "ice-silver"
      ? "silver"
      : "midnight";
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [newTask, setNewTask] = useState(emptyTask);

  const pageRef = useRef(null);

  // Get logged-in user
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
    "Nithya shree B.C";

  const firstLetter = userName.charAt(0).toUpperCase();

  // Theme synchronization
  useEffect(() => {
    const selectedTheme =
      theme === "silver" ? "ice-silver" : "midnight";

    document.documentElement.setAttribute(
      "data-tl-theme",
      selectedTheme
    );

    localStorage.setItem("teamLeadTheme", selectedTheme);
    localStorage.setItem("tl-theme", theme);
  }, [theme]);

  // Scroll reveal animations
  useEffect(() => {
    const elements =
      pageRef.current?.querySelectorAll(".task-reveal");

    if (!elements?.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("task-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    elements.forEach((element) => {
      observer.observe(element);
    });

    return () => observer.disconnect();
  }, [tasks, showForm, search, statusFilter, priorityFilter]);

  // Logout
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    window.location.href = "/login";
  };

  // Magnetic button animation
  const handleMagnetic = (event) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();

    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;

    button.style.transform =
      `translate(${x * 0.12}px, ${y * 0.12}px)`;
  };

  const resetMagnetic = (event) => {
    event.currentTarget.style.transform = "translate(0, 0)";
  };

  // Create task
  const handleAddTask = (event) => {
    event.preventDefault();

    if (
      !newTask.title.trim() ||
      !newTask.member ||
      !newTask.deadline
    ) {
      alert("Please fill in the required fields.");
      return;
    }

    const task = {
      ...newTask,
      title: newTask.title.trim(),
      id: Date.now(),
    };

    setTasks((previous) => [task, ...previous]);
    setNewTask({ ...emptyTask });
    setShowForm(false);
  };

  // Update task status
  const updateStatus = (id, status) => {
    setTasks((previous) =>
      previous.map((task) =>
        task.id === id ? { ...task, status } : task
      )
    );
  };

  // Task statistics
  const total = tasks.length;

  const todo = tasks.filter(
    (task) => task.status === "To Do"
  ).length;

  const progress = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  const completed = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  const stats = [
    {
      label: "Total Tasks",
      value: total,
      icon: "▤",
      color: "coral",
    },
    {
      label: "To Do",
      value: todo,
      icon: "◷",
      color: "purple",
    },
    {
      label: "In Progress",
      value: progress,
      icon: "↗",
      color: "blue",
    },
    {
      label: "Completed",
      value: completed,
      icon: "✓",
      color: "mint",
    },
  ];

  // Search and filters
  const filteredTasks = tasks.filter((task) => {
    const searchText = search.toLowerCase().trim();

    const matchesSearch =
      task.title.toLowerCase().includes(searchText) ||
      task.member.toLowerCase().includes(searchText) ||
      task.project.toLowerCase().includes(searchText);

    const matchesStatus =
      statusFilter === "All" ||
      task.status === statusFilter;

    const matchesPriority =
      priorityFilter === "All" ||
      task.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  return (
    <div
      className="tl-task-app"
      data-tl-theme={theme}
      ref={pageRef}
    >

      {/* LEFT SIDEBAR - SAME AS DASHBOARD */}

      <aside className="tl-task-sidebar">

        <div className="tl-task-sidebar-brand">
          <div>
            <strong>NEXUS.</strong>
            <small>ERP</small>
          </div>
        </div>

        <div className="tl-task-workspace">
          <span>▱</span>

          <div>
            <strong>Team Workspace</strong>
            <small>Engineering</small>
          </div>
        </div>

        <p className="tl-task-side-label">WORKSPACE</p>

        <nav className="tl-task-navigation">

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
          type="button"
          className="tl-task-logout"
          onClick={logout}
        >
          ↪ Logout
        </button>

      </aside>

      {/* MAIN CONTENT AREA */}

      <div className="tl-task-content">

        {/* TOP NAVIGATION */}

        <header className="tl-task-topbar">

          <div className="tl-task-top-actions">

            <select
              className="tl-theme-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              aria-label="Select theme"
            >
              <option value="midnight">
                ☾ Midnight Lumen
              </option>

              <option value="silver">
                ☼ Ice Silver
              </option>
            </select>

            <div className="tl-task-user">

              <span className="user-avatar">
                {firstLetter}
              </span>

              <div>
                <strong>{userName}</strong>
                <small>Team Lead</small>
              </div>

            </div>

          </div>

        </header>

        {/* MAIN TASK CONTENT */}

        <main className="tl-task-main">

          {/* PAGE HEADING */}

          <section className="tl-task-heading task-reveal">

            <div>
              <span className="tl-task-eyebrow">
                ✦ TEAM WORKSPACE
              </span>

              <h1>
                Task <span>Management</span>
              </h1>

              <p>
                Organize tasks, assign responsibilities and
                monitor your team's progress.
              </p>
            </div>

            <button
              type="button"
              className="tl-create-btn magnetic-btn"
              onClick={() => setShowForm(true)}
              onMouseMove={handleMagnetic}
              onMouseLeave={resetMagnetic}
            >
              + Create New Task
            </button>

          </section>

          {/* STATISTICS */}

          <section className="tl-task-stats">

            {stats.map((stat, index) => (
              <div
                className={`tl-stat-card task-reveal ${stat.color}`}
                key={stat.label}
                style={{ "--delay": `${index * 100}ms` }}
              >

                <div className="tl-stat-top">

                  <span className="tl-stat-icon">
                    {stat.icon}
                  </span>

                  <span className="tl-stat-arrow">
                    ↗
                  </span>

                </div>

                <p>{stat.label}</p>

                <h2>
                  {String(stat.value).padStart(2, "0")}
                </h2>

                <small>Team task overview</small>

              </div>
            ))}

          </section>

          {/* ALL TASKS */}

          <section className="tl-task-panel task-reveal">

            <div className="tl-task-panel-heading">

              <div>
                <h2>All Tasks</h2>

                <p>
                  Manage and monitor assigned team tasks.
                </p>
              </div>

              <span className="tl-task-count">
                {filteredTasks.length} Tasks
              </span>

            </div>

            {/* SEARCH AND FILTERS */}

            <div className="tl-task-filters">

              <div className="tl-filter-search">
                <span>⌕</span>

                <input
                  type="text"
                  placeholder="Search tasks or members..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
              >
                <option value="All">All Status</option>
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Review">Review</option>
                <option value="Completed">Completed</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                aria-label="Filter by priority"
              >
                <option value="All">All Priorities</option>
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>

            </div>

            {/* TASK LIST */}

            <div className="tl-task-list">

              {filteredTasks.length === 0 ? (

                <div className="tl-task-empty">
                  <span>◇</span>
                  <h3>No tasks found</h3>

                  <p>
                    Try changing your search or filters.
                  </p>
                </div>

              ) : (

                filteredTasks.map((task, index) => (
                  <article
                    className="tl-task-item task-reveal"
                    key={task.id}
                    style={{ "--delay": `${index * 80}ms` }}
                  >

                    <div className="tl-task-item-main">

                      <div className="tl-task-item-icon">
                        ▤
                      </div>

                      <div className="tl-task-details">

                        <h3>{task.title}</h3>

                        <p>{task.description}</p>

                        <div className="tl-task-meta">

                          <span>
                            Project: {task.project || "Not specified"}
                          </span>

                          <span>
                            Assigned to: {task.member}
                          </span>

                          <span>
                            Due: {task.deadline}
                          </span>

                        </div>

                      </div>

                    </div>

                    <div className="tl-task-item-actions">

                      <span
                        className={`tl-priority ${task.priority.toLowerCase()}`}
                      >
                        {task.priority}
                      </span>

                      <select
                        className={`tl-status-select ${task.status
                          .toLowerCase()
                          .replace(" ", "-")}`}
                        value={task.status}
                        onChange={(e) =>
                          updateStatus(task.id, e.target.value)
                        }
                        aria-label={`Update status for ${task.title}`}
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Review">Review</option>
                        <option value="Completed">Completed</option>
                      </select>

                    </div>

                  </article>
                ))

              )}

            </div>

          </section>

          {/* CREATE TASK MODAL */}

          {showForm && (

            <div
              className="tl-task-modal-overlay"
              onClick={() => setShowForm(false)}
            >

              <div
                className="tl-task-modal"
                onClick={(e) => e.stopPropagation()}
              >

                <div className="tl-modal-heading">

                  <div>
                    <span>✦ NEW TASK</span>
                    <h2>Create a Task</h2>

                    <p>
                      Add a task and assign it to a team member.
                    </p>
                  </div>

                  <button
                    className="tl-modal-close"
                    onClick={() => setShowForm(false)}
                    type="button"
                    aria-label="Close"
                  >
                    ×
                  </button>

                </div>

                <form onSubmit={handleAddTask}>

                  <label>
                    Task Title *

                    <input
                      type="text"
                      placeholder="Enter task title"
                      value={newTask.title}
                      onChange={(e) =>
                        setNewTask({
                          ...newTask,
                          title: e.target.value,
                        })
                      }
                      required
                    />
                  </label>

                  <label>
                    Description

                    <textarea
                      placeholder="Describe the task..."
                      value={newTask.description}
                      onChange={(e) =>
                        setNewTask({
                          ...newTask,
                          description: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Project

                    <input
                      type="text"
                      placeholder="Enter project name"
                      value={newTask.project}
                      onChange={(e) =>
                        setNewTask({
                          ...newTask,
                          project: e.target.value,
                        })
                      }
                    />
                  </label>

                  <div className="tl-modal-row">

                    <label>
                      Assign Member *

                      <select
                        value={newTask.member}
                        onChange={(e) =>
                          setNewTask({
                            ...newTask,
                            member: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="">Select member</option>

                        {members.map((member) => (
                          <option key={member} value={member}>
                            {member}
                          </option>
                        ))}

                      </select>
                    </label>

                    <label>
                      Priority

                      <select
                        value={newTask.priority}
                        onChange={(e) =>
                          setNewTask({
                            ...newTask,
                            priority: e.target.value,
                          })
                        }
                      >
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    </label>

                  </div>

                  <label>
                    Deadline *

                    <input
                      type="date"
                      value={newTask.deadline}
                      onChange={(e) =>
                        setNewTask({
                          ...newTask,
                          deadline: e.target.value,
                        })
                      }
                      required
                    />
                  </label>

                  <div className="tl-modal-buttons">

                    <button
                      type="button"
                      className="tl-cancel-btn"
                      onClick={() => setShowForm(false)}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="tl-create-btn"
                    >
                      Create Task →
                    </button>

                  </div>

                </form>

              </div>

            </div>

          )}

          {/* FOOTER */}

          <footer className="tl-task-footer">
            NEXUS ERP · Team Lead Workspace
          </footer>

        </main>

      </div>

    </div>
  );
}

export default TeamLeadTasks;
