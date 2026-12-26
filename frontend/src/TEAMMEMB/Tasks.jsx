

import { useMemo, useState } from "react";
import {
  ClipboardList, CalendarDays, Search, Send, CheckCircle2,
  Upload, X, Paperclip, List, Grid2X2,
  Target, BookOpen, Code2, Sparkles
} from "lucide-react";
import "./Tasks.css";

const initialTasks = [];

const tabs = ["All Tasks", "To Do", "In Progress", "Review", "Completed"];

export default function Tasks({
  theme = "dark",
  onOpenChecklist = () => {}
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [activeTab, setActiveTab] = useState("All Tasks");
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("All");

  const [view, setView] = useState("list");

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
    <div className="tm-tasks-page" data-theme={theme}>
     {/* ANIMATED TASK HERO */}
<section className="tm-task-hero">

  <div className="tm-task-hero-content">
    <span className="tm-task-eyebrow">
      <Sparkles size={14} /> YOUR WORKSPACE
    </span>

    <h1>Task Command Center</h1>

    

    <div className="tm-hero-progress">
      <div className="tm-hero-progress-info">
        <span>Overall completion</span>
        <strong>{completionRate}%</strong>
      </div>

      <div className="tm-hero-progress-track">
        <div
          className="tm-hero-progress-fill"
          style={{ width: `${completionRate}%` }}
        />
      </div>

      <small>
        {completedCount} of {tasks.length} tasks completed
      </small>
    </div>
  </div>

  <div className="tm-task-hero-art">

    <div className="tm-orbit tm-orbit-one" />
    <div className="tm-orbit tm-orbit-two" />

    <div className="tm-floating-icon tm-float-book">
      <BookOpen size={29} />
    </div>

    <div className="tm-floating-icon tm-float-code">
      <Code2 size={30} />
    </div>

    <div className="tm-floating-icon tm-float-target">
      <Target size={34} />
    </div>

    <div className="tm-hero-clipboard">
      <ClipboardList size={58} />
      <span />
      <span />
      <span />
    </div>

    <div className="tm-hero-sparkle sparkle-one">✦</div>
    <div className="tm-hero-sparkle sparkle-two">✧</div>
    <div className="tm-hero-sparkle sparkle-three">✦</div>

  </div>

</section>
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
  filteredTasks.map(task => (
    <div className="tm-task-row" key={task.id}>

      <div className="tm-task-name-cell">
        <span className="tm-task-number">{task.id}</span>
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
            setRemarks("");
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
  ))
)}
        {filteredTasks.length === 0 && (
          <div className="tm-task-empty">
            No tasks found. Try changing your search or filters.
          </div>
        )}
      </div>

      
    </div>
  );
}
