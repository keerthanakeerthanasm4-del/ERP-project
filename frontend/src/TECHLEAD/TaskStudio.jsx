import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight, BarChart3, Check, ChevronDown, ClipboardList, Folder, List, Pencil,
  PlusCircle, RotateCw, Send, Trash2, Users, X,
} from "lucide-react";
import { currentToken as token, techLeadApi } from "./techLeadApi.js";
import { demoProjects, demoTasks } from "./taskStudioDemo.js";
import "./TaskStudio.css";

const blank = { projectId: "", phaseId: "", teamLeadId: "", title: "", description: "", priority: "", startDate: "", deadline: "" };
const priorityOptions = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const statusLabels = { TODO: "Pending", IN_PROGRESS: "In Progress", SUBMITTED: "Submitted", COMPLETED: "Completed" };
function dateInput(value) {
  return typeof value === "string" ? value.slice(0, 10) : "";
}

function displayDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  });
}

function Avatar({ name }) {
  return <span className="ts-avatar" aria-hidden="true">{(name || "?").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>;
}

function FormDropdown({ label, value, options, placeholder, emptyMessage, onChange }) {
  const id = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = options.find((option) => String(option.value) === String(value));

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  function show() {
    const index = options.findIndex((option) => String(option.value) === String(value));
    setActive(Math.max(0, index));
    setOpen(true);
  }
  function choose(option) {
    onChange(String(option.value));
    setOpen(false);
    trigger.current?.focus();
  }
  function onKeyDown(event) {
    if (event.key === "Escape") {
      setOpen(false);
      trigger.current?.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) show();
      else if (options.length) setActive((index) => (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
    } else if ((event.key === "Enter" || event.key === " ") && open && options[active]) {
      event.preventDefault();
      choose(options[active]);
    } else if (event.key === "Tab") setOpen(false);
  }

  return <div className="ts-dropdown-field" ref={root} onKeyDown={onKeyDown}>
    <span id={`${id}-label`} className="ts-dropdown-label">{label} <em>*</em></span>
    <button type="button" role="combobox" ref={trigger} className={`ts-dropdown-trigger ${open ? "is-open" : ""}`}
      aria-labelledby={`${id}-label ${id}-value`} aria-haspopup="listbox" aria-expanded={open}
      aria-required="true" aria-activedescendant={open && options[active] ? `${id}-option-${active}` : undefined}
      aria-controls={open ? `${id}-list` : undefined}
      onClick={() => open ? setOpen(false) : show()}>
      <span id={`${id}-value`} className={!selected ? "ts-dropdown-placeholder" : ""}>{selected?.label || placeholder}</span>
      <span className="ts-dropdown-icons" aria-hidden="true">{selected && <Check size={16} />}<ChevronDown size={19} /></span>
    </button>
    {open && <div className="ts-dropdown-menu" id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`}>
      {options.length ? options.map((option, index) => <button type="button" role="option" tabIndex={-1}
        id={`${id}-option-${index}`} aria-selected={String(option.value) === String(value)} key={option.value}
        className={index === active ? "is-highlighted" : ""} onMouseEnter={() => setActive(index)}
        onClick={() => choose(option)}>
        {option.label}{String(option.value) === String(value) && <Check size={16} />}
      </button>) : <p>{emptyMessage}</p>}
    </div>}
  </div>;
}

function StatusChart({ tasks, unavailable }) {
  const total = tasks.length;
  const counts = [
    ["Completed", tasks.filter((t) => t.status === "COMPLETED").length, "#ae70e6"],
    ["In Progress", tasks.filter((t) => ["IN_PROGRESS", "SUBMITTED"].includes(t.status)).length, "#d2b7ff"],
    ["Pending", tasks.filter((t) => t.status === "TODO").length, "#ff947d"],
  ];
  let position = 0;
  const segments = counts.map(([, count, color]) => {
    const start = position;
    position += total ? count / total * 100 : 0;
    return `${color} ${start}% ${position}%`;
  }).join(", ");
  return <section className="ts-card ts-status-card">
    <h2><span className="ts-heading-icon"><BarChart3 size={23} /></span> Task Status</h2>
    <div className="ts-status-content">
      <div className="ts-donut"
        role="img" aria-label={unavailable ? "Task status unavailable" : `Task status: ${counts.map(([label, count]) => `${label} ${count}`).join(", ")}`}>
        <span className={`ts-donut-ring ${total ? "ts-animate-ring" : "ts-empty-ring"}`} aria-hidden="true"
          style={{ background: total ? `conic-gradient(${segments})` : undefined }} />
        <div><strong>{unavailable ? "—" : total}</strong><small>Tasks</small></div>
      </div>
      <div className="ts-legend">{counts.map(([label, count, color]) => <div key={label}>
        <i style={{ background: color }} /><span>{label}</span><b>{unavailable ? "—" : String(count).padStart(2, "0")}</b>
        <small>{unavailable ? "—" : `(${total ? Math.round(count / total * 100) : 0}%)`}</small>
      </div>)}</div>
    </div>
  </section>;
}

function WorkloadChart({ projects, tasks }) {
  const leads = [...new Map(projects.flatMap((p) => p.teamLeads).map((lead) => [lead.userId, lead])).values()]
    .map((lead) => ({ ...lead, count: tasks.filter((task) => Number(task.teamLeadId) === lead.userId).length }))
    .sort((a, b) => b.count - a.count);
  const max = Math.max(4, ...leads.map((lead) => lead.count));
  const ceiling = Math.ceil(max / 4) * 4;
  return <section className="ts-card ts-load-card">
    <h2><span className="ts-heading-icon"><Users size={24} /></span> Team Lead Task Load</h2>
    <p>Number of tasks assigned to each Team Lead</p>
    {leads.length ? <div className="ts-chart-scroll"><div className="ts-chart" style={{ minWidth: Math.max(210, leads.length * 50) }}>
      <div className="ts-y-axis">{[4, 3, 2, 1, 0].map((n) => <span key={n}>{ceiling * n / 4}</span>)}</div>
      <div className="ts-bars">{leads.map((lead) => <div className="ts-bar-column" key={lead.userId}>
        <div className="ts-bar-track"><div className="ts-bar" style={{ height: `${lead.count / ceiling * 100}%` }}>
          <b>{lead.count}</b></div></div><small title={lead.name}>{lead.name}</small>
      </div>)}</div>
    </div></div> : <div className="ts-empty-chart">
      <div className="ts-empty-chart-grid" aria-hidden="true"><span /></div>
      <p>No Team Lead workload data yet.</p>
    </div>}
  </section>;
}

export default function TaskStudio() {
  const [params] = useSearchParams();
  const preview = params.get("preview") === "1";
  return <StudioContent key={preview ? "preview" : "live"} preview={preview} />;
}

function StudioContent({ preview }) {
  const [projects, setProjects] = useState(preview ? demoProjects : []);
  const [tasks, setTasks] = useState(preview ? demoTasks : []);
  const [loading, setLoading] = useState(!preview);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [viewAll, setViewAll] = useState(false);
  const [graphReplay, setGraphReplay] = useState(0);
  const [projectFilter, setProjectFilter] = useState(null);
  const formRef = useRef(null);
  const selectedProject = useMemo(() => projects.find((p) => p.id === form.projectId), [projects, form.projectId]);
  const activeProjectId = projectFilter ?? projects[0]?.id ?? "";
  const visibleProjects = activeProjectId ? projects.filter((p) => p.id === activeProjectId) : projects;
  const filteredTasks = activeProjectId ? tasks.filter((t) => t.projectId === activeProjectId) : tasks;

  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    techLeadApi.getTaskStudio(controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setProjects(result.projects || []);
      setTasks(result.tasks || []);
      setLoading(false);
    }).catch((err) => {
      if (controller.signal.aborted) return;
      setError(err.message);
      setLoading(false);
    });
    return () => controller.abort();
  }, [preview, attempt]);

  function change(field, value) {
    setForm((current) => field === "projectId"
      ? { ...current, projectId: value, phaseId: "", teamLeadId: "" }
      : { ...current, [field]: value });
  }
  function clear() {
    setForm(blank); setEditing(null); setFormError("");
  }
  function edit(task) {
    setForm({ projectId: task.projectId, phaseId: String(task.phaseId), teamLeadId: String(task.teamLeadId),
      title: task.title, description: task.description || "", priority: task.priority,
      startDate: dateInput(task.startDate), deadline: dateInput(task.deadline) });
    setEditing(task.id); setFormError(""); setMessage("");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  async function submit(event) {
    event.preventDefault();
    if (!projects.length) return;
    if (!form.projectId || !form.phaseId || !form.teamLeadId || !form.priority) {
      setFormError("Select a project, phase, priority and Team Lead."); return;
    }
    if (form.startDate && form.startDate > form.deadline) {
      setFormError("Deadline must be on or after the start date."); return;
    }
    setBusy(true); setFormError(""); setMessage("");
    try {
      const result = preview ? { task: {
        ...form, id: editing || `demo-${Date.now()}`, status: "TODO",
        projectName: selectedProject?.name,
        teamLeadName: selectedProject?.teamLeads.find((lead) => String(lead.userId) === form.teamLeadId)?.name,
      } } : editing ? await techLeadApi.updateTask(editing, form) : await techLeadApi.createTask(form);
      const task = result.task;
      setTasks((current) => editing ? current.map((t) => t.id === editing ? task : t) : [task, ...current]);
      if (activeProjectId && activeProjectId !== task.projectId) setProjectFilter(task.projectId);
      setMessage(editing ? "Task updated." : "Task assigned.");
      clear();
    } catch (err) { setFormError(err.message); }
    finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true); setMessage("");
    try {
      if (!preview) await techLeadApi.deleteTask(deleting.id);
      setTasks((current) => current.filter((t) => t.id !== deleting.id));
      if (editing === deleting.id) clear();
      setDeleting(null); setMessage("Task deleted.");
    } catch (err) { setMessage(err.message); setDeleting(null); }
    finally { setBusy(false); }
  }
  const visibleTasks = viewAll ? filteredTasks : filteredTasks.slice(0, 5);
  return <section className="ts-page">
    <header className="ts-page-heading">
      <div className="ts-title-icon"><ClipboardList size={31} /></div>
      <div><h1>Task Studio</h1><p>Create, assign, edit and manage tasks for your project team.</p></div>
      <label className="ts-project-filter"><Folder size={17} aria-hidden="true" />
        <span>Project</span>
        <select aria-label="Filter Task Studio by project" value={activeProjectId} disabled={loading || !projects.length}
          onChange={(event) => { setProjectFilter(event.target.value); setViewAll(false); }}>
          <option value="">All projects</option>
          {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
      </label>
    </header>
    <div className="ts-banner">
      {preview ? <>Demo mode · Sample data resets on reload. <Link to="/tech-lead/assign-tasks">Open live workspace</Link></> :
        <Link to="?preview=1">Try with sample data</Link>}
      <button type="button" onClick={() => setGraphReplay((n) => n + 1)} disabled={loading}>
        <RotateCw size={15} /> Replay graphs
      </button>
    </div>
    {error && <div className="ts-banner" role="alert">{error}
      {!token() ? <Link to="/login">Go to sign in</Link> :
        <button onClick={() => { setError(""); setLoading(true); setAttempt((n) => n + 1); }}>Retry</button>}
      <Link to="?preview=1">Try sample data</Link></div>}
    {message && <div className="ts-banner" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss message"><X size={16} /></button></div>}
    {loading ? <p className="ts-empty">Loading Task Studio…</p> : <>
      <div className="ts-overview"><StatusChart key={`status-${activeProjectId}-${graphReplay}`} tasks={filteredTasks} unavailable={!!error} /><WorkloadChart key={`load-${activeProjectId}-${graphReplay}`} projects={visibleProjects} tasks={filteredTasks} /></div>
      <div className="ts-workspace">
        <section className="ts-card ts-form-card" ref={formRef}>
          <h2><span className="ts-heading-icon"><PlusCircle size={23} /></span> {editing ? "Edit Task" : "Create & Assign Task"}</h2>
          <form className="ts-form" onSubmit={submit}>
            <fieldset className="ts-form-fields" disabled={busy}>
            <div className="ts-fields">
              <FormDropdown label="Project" value={form.projectId} placeholder="Select project"
                options={projects.map((p) => ({ value: p.id, label: p.name }))}
                emptyMessage="No assigned projects available yet." onChange={(value) => change("projectId", value)} />
              <label>Deadline <em>*</em><input type="date" required min={form.startDate || undefined} value={form.deadline}
                onClick={(event) => { try { event.currentTarget.showPicker?.(); } catch { /* Native picker remains available. */ } }}
                onChange={(e) => change("deadline", e.target.value)} /></label>
              <FormDropdown label="Phase" value={form.phaseId} placeholder="Select phase"
                options={(selectedProject?.phases || []).map((p) => ({ value: p.id, label: p.name }))}
                emptyMessage={selectedProject ? "No phases available for this project." : "Select a project first."}
                onChange={(value) => change("phaseId", value)} />
              <FormDropdown label="Priority" value={form.priority} placeholder="Select priority"
                options={priorityOptions.map((p) => ({ value: p, label: p[0] + p.slice(1).toLowerCase() }))}
                emptyMessage="No priorities available." onChange={(value) => change("priority", value)} />
              <label className="ts-full">Task Title <em>*</em><input required maxLength={200} placeholder="Enter task title…" value={form.title} onChange={(e) => change("title", e.target.value)} /></label>
              <FormDropdown label="Team Lead" value={form.teamLeadId} placeholder="Select Team Lead"
                options={(selectedProject?.teamLeads || []).map((l) => ({ value: l.userId, label: l.name }))}
                emptyMessage={selectedProject ? "No Team Leads available for this project." : "Select a project first."}
                onChange={(value) => change("teamLeadId", value)} />
              <label className="ts-full">Description <em>*</em><textarea required maxLength={5000} rows={3}
                placeholder="Describe the task, requirements and expected output…" value={form.description} onChange={(e) => change("description", e.target.value)} /></label>
            </div>
            </fieldset>
            {formError && <p className="ts-error" role="alert">{formError}</p>}
            {!projects.length && <p className="ts-empty">{error ? "Sign in or reconnect to load your projects." : "No projects are assigned to this Tech Lead."}</p>}
            <div className="ts-form-actions"><button type="button" className="ts-secondary" onClick={clear} disabled={busy}><RotateCw size={16} /> Clear</button>
              <button className="ts-primary" disabled={busy || !!error || !projects.length}><Send size={16} /> {busy ? "Saving…" : editing ? "Save changes" : "Assign Task"}</button></div>
          </form>
        </section>
        <section className="ts-card ts-table-card">
          <div className="ts-table-heading"><h2><span className="ts-heading-icon"><List size={23} /></span> My Assigned Tasks</h2>
            <button className="ts-view" onClick={() => setViewAll((v) => !v)}>{viewAll ? "Show less" : "View All"} <ArrowRight size={16} /></button></div>
          <div className="ts-table-scroll"><table><thead><tr><th>#</th><th>Task Title</th><th>Project</th><th>Team Lead</th><th>Priority</th><th>Status</th><th>Deadline</th><th>Action</th></tr></thead>
            <tbody>{visibleTasks.map((task, index) => <tr key={task.id}>
              <td>{index + 1}</td><td className="ts-task-title">{task.title}</td><td>{task.projectName}</td>
              <td><span className="ts-lead"><Avatar name={task.teamLeadName} />{task.teamLeadName}</span></td>
              <td><span className={`ts-priority ${task.priority.toLowerCase()}`}>{task.priority}</span></td>
              <td><span className={`ts-status ${task.status.toLowerCase()}`}>{statusLabels[task.status] || task.status}</span></td>
              <td>{displayDate(task.deadline)}</td><td><div className="ts-row-actions">
                <button onClick={() => edit(task)} disabled={task.status !== "TODO"} aria-label={`Edit ${task.title}`} title="Edit pending task"><Pencil size={15} /></button>
                <button onClick={() => setDeleting(task)} disabled={task.status !== "TODO"} aria-label={`Delete ${task.title}`} title="Delete pending task"><Trash2 size={15} /></button>
              </div></td></tr>)}</tbody></table></div>
          {!filteredTasks.length && <p className="ts-empty">{error ? "Task data will appear when your account is connected." : "No tasks assigned for this project yet."}</p>}
        </section>
      </div>
    </>}
    {deleting && <div className="ts-overlay"><section className="ts-card ts-confirm" role="alertdialog" aria-modal="true" aria-labelledby="ts-delete-title">
      <h2 id="ts-delete-title">Delete task?</h2><p>Delete “{deleting.title}”? This cannot be undone.</p>
      <div className="ts-form-actions"><button className="ts-secondary" onClick={() => setDeleting(null)} disabled={busy}>Cancel</button>
        <button className="ts-primary" onClick={remove} disabled={busy}><Trash2 size={16} /> Delete</button></div>
    </section></div>}
  </section>;
}
