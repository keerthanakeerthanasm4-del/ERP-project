
import { useState } from "react";
import {
  ClipboardList, CalendarDays, Clock3, CheckCircle2,
  Circle, ChevronDown, ChevronUp, Upload, FileText,
  Send, AlertCircle, X, Paperclip
} from "lucide-react";
import "./Tasks.css";

const initialTasks = [
  {
    id: 1,
    title: "Design Login Page",
    project: "ERP Management System",
    phase: "Phase 1",
    description: "Create the responsive login page according to the approved project design.",
    priority: "High",
    deadline: "28 December 2026",
    status: "In Progress",
    assignedBy: "Team Lead",
    checklist: [
      "Study the approved UI design",
      "Create the login page layout",
      "Implement form validation",
      "Test the login page",
    ],
  },
  {
    id: 2,
    title: "Develop Dashboard UI",
    project: "ERP Management System",
    phase: "Phase 1",
    description: "Develop the dashboard interface and connect the required UI components.",
    priority: "Medium",
    deadline: "30 December 2026",
    status: "Pending",
    assignedBy: "Team Lead",
    checklist: [
      "Create dashboard structure",
      "Build dashboard cards",
      "Implement responsive layout",
    ],
  },
  {
    id: 3,
    title: "Prepare Project Documentation",
    project: "ERP Management System",
    phase: "Phase 1",
    description: "Prepare the technical documentation and upload the completed document.",
    priority: "Low",
    deadline: "2 January 2027",
    status: "In Progress",
    assignedBy: "Team Lead",
    checklist: [
      "Prepare introduction",
      "Document project objectives",
      "Add system architecture",
      "Review final document",
    ],
  },
];

export default function Tasks({ theme = "dark" }) {
  const [tasks, setTasks] = useState(initialTasks);
  const [expanded, setExpanded] = useState(1);
  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [filter, setFilter] = useState("All");

  const updateChecklist = (taskId, index) => {
    setTasks(previous =>
      previous.map(task =>
        task.id === taskId
          ? {
              ...task,
              checklist: task.checklist.map((item, i) =>
                i === index
                  ? { ...item, completed: !item.completed }
                  : item
              ),
            }
          : task
      )
    );
  };

  const completedCount = task =>
    task.checklist.filter(item =>
      typeof item === "object" && item.completed
    ).length;

  const progress = task =>
    Math.round((completedCount(task) / task.checklist.length) * 100);

  const filteredTasks = tasks.filter(task =>
    filter === "All" || task.status === filter
  );

  const submitTask = () => {
    if (!selectedFile) {
      alert("Please attach your completed work or proof.");
      return;
    }

    setTasks(previous =>
      previous.map(task =>
        task.id === selectedTask.id
          ? {
              ...task,
              status: "Submitted",
              submittedFile: selectedFile.name,
              remarks,
            }
          : task
      )
    );

    setSelectedTask(null);
    setSelectedFile(null);
    setRemarks("");
  };

  const counts = {
    total: tasks.length,
    pending: tasks.filter(t => t.status === "Pending").length,
    progress: tasks.filter(t => t.status === "In Progress").length,
    submitted: tasks.filter(t => t.status === "Submitted").length,
  };

  return (
    <div className="tm-tasks-page" data-theme={theme}>

      <div className="tm-tasks-heading">
        <div>
          <span className="tm-tasks-eyebrow">TEAM MEMBER WORKSPACE</span>
          <h1>Assigned Tasks</h1>
          <p>View your assigned work, track progress and submit completed tasks.</p>
        </div>
        <div className="tm-task-project-label">
          <ClipboardList size={19}/>
          <span>ERP Management System</span>
        </div>
      </div>

      <div className="tm-task-summary">
        <div className="tm-task-summary-card">
          <ClipboardList/>
          <div><strong>{counts.total}</strong><span>Total Tasks</span></div>
        </div>
        <div className="tm-task-summary-card">
          <Clock3/>
          <div><strong>{counts.pending}</strong><span>Pending</span></div>
        </div>
        <div className="tm-task-summary-card">
          <AlertCircle/>
          <div><strong>{counts.progress}</strong><span>In Progress</span></div>
        </div>
        <div className="tm-task-summary-card">
          <CheckCircle2/>
          <div><strong>{counts.submitted}</strong><span>Submitted</span></div>
        </div>
      </div>

      <div className="tm-task-list-heading">
        <div>
          <h2>Work Assignments</h2>
          <p>Tasks assigned to you by your Team Lead</p>
        </div>

        <select
          value={filter}
          onChange={e => setFilter(e.target.value)}
          aria-label="Filter tasks"
        >
          <option>All</option>
          <option>Pending</option>
          <option>In Progress</option>
          <option>Submitted</option>
        </select>
      </div>

      <div className="tm-task-cards">
        {filteredTasks.map(task => {
          const isExpanded = expanded === task.id;
          const percentage = progress(task);

          return (
            <article className="tm-task-card" key={task.id}>

              <div className="tm-task-card-top">
                <div className="tm-task-icon">
                  <FileText size={23}/>
                </div>

                <div className="tm-task-main-info">
                  <div className="tm-task-labels">
                    <span>{task.phase}</span>
                    <span className={"tm-task-priority " + task.priority.toLowerCase()}>
                      {task.priority} Priority
                    </span>
                  </div>

                  <h3>{task.title}</h3>
                  <p>{task.project}</p>
                </div>

                <span className={"tm-task-status " +
                  task.status.toLowerCase().replace(" ", "-")}>
                  {task.status}
                </span>
              </div>

              <p className="tm-task-description">{task.description}</p>

              <div className="tm-task-information">
                <span><CalendarDays size={16}/> {task.deadline}</span>
                <span><Clock3 size={16}/> Assigned by {task.assignedBy}</span>
              </div>

              <div className="tm-task-progress-heading">
                <span>Task Progress</span>
                <strong>{percentage}%</strong>
              </div>

              <div className="tm-task-progress-track">
                <div style={{ width: `${percentage}%` }}/>
              </div>

              <button
                className="tm-task-expand"
                onClick={() => setExpanded(isExpanded ? null : task.id)}
              >
                <span>
                  Checklist ({completedCount(task)}/{task.checklist.length})
                </span>
                {isExpanded ? <ChevronUp/> : <ChevronDown/>}
              </button>

              {isExpanded && (
                <div className="tm-task-checklist">
                  {task.checklist.map((item, index) => {
                    const completed =
                      typeof item === "object" && item.completed;

                    return (
                      <label key={index} className="tm-task-check-item">
                        <input
                          type="checkbox"
                          checked={!!completed}
                          disabled={task.status === "Submitted"}
                          onChange={() => updateChecklist(task.id, index)}
                        />
                        {completed
                          ? <CheckCircle2 size={18}/>
                          : <Circle size={18}/>}
                        <span>{typeof item === "string" ? item : item.text}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {task.submittedFile && (
                <div className="tm-task-submitted-file">
                  <Paperclip size={16}/>
                  Submitted file: {task.submittedFile}
                </div>
              )}

              <div className="tm-task-actions">
                <span>
                  {task.status === "Submitted"
                    ? "Awaiting review from Team Lead"
                    : "Complete your work and submit it"}
                </span>

                <button
                  className="tm-submit-task"
                  disabled={task.status === "Submitted"}
                  onClick={() => setSelectedTask(task)}
                >
                  <Send size={17}/>
                  {task.status === "Submitted" ? "Submitted" : "Submit Task"}
                </button>
              </div>

            </article>
          );
        })}

        {filteredTasks.length === 0 && (
          <div className="tm-task-no-results">
            <ClipboardList size={35}/>
            <h3>No tasks found</h3>
            <p>There are no tasks under this filter.</p>
          </div>
        )}
      </div>

      {selectedTask && (
        <div className="tm-task-modal-overlay">
          <div className="tm-task-modal">

            <button
              className="tm-task-modal-close"
              onClick={() => {
                setSelectedTask(null);
                setSelectedFile(null);
              }}
              aria-label="Close submission window"
            >
              <X/>
            </button>

            <span className="tm-tasks-eyebrow">WORK SUBMISSION</span>
            <h2>{selectedTask.title}</h2>
            <p>Attach your completed work or required proof.</p>

            <label className="tm-upload-area">
              <Upload size={30}/>
              <strong>{selectedFile ? selectedFile.name : "Upload your completed work"}</strong>
              <span>Choose a file from your computer</span>
              <input
                type="file"
                onChange={e => setSelectedFile(e.target.files?.[0] || null)}
              />
            </label>

            <label className="tm-task-remarks-label">
              Submission remarks
              <textarea
                value={remarks}
                onChange={e => setRemarks(e.target.value)}
                placeholder="Describe the work you have completed..."
                rows={4}
              />
            </label>

            <div className="tm-task-modal-actions">
              <button
                className="tm-task-cancel"
                onClick={() => setSelectedTask(null)}
              >
                Cancel
              </button>
              <button className="tm-submit-task" onClick={submitTask}>
                <Send size={17}/> Submit Work
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
