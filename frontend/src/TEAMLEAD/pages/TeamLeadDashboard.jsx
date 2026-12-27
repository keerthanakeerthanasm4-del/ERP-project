import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, FolderKanban, Users, Layers, CalendarDays, UserRound,
  LogOut, Menu, RefreshCw, ChevronRight, FolderOpen, Clock3, Activity,
  ChartNoAxesCombined, Gauge, ChartColumn, ArrowUpRight, CalendarClock, Moon, Sun, Palette,
} from "lucide-react";
import { API_URL } from "../../api.js";

import "../styles/TeamLeadDashboard.css";

const pages = [
  ["Dashboard", LayoutDashboard],
  ["My Projects", FolderKanban],
  ["Project Phases", Layers],
  ["Team Members", Users],
  ["Deadlines", CalendarDays],
  ["My Profile", UserRound],
];
// Dashboard colour modes
const TEAM_LEAD_THEMES = [
  { id: "midnight", label: "Midnight Lumen", icon: Moon },
  { id: "silver", label: "Ice Silver", icon: Sun },
];

const THEME_KEY = "nexus-team-lead-theme";

function readDashboardTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (TEAM_LEAD_THEMES.some(mode => mode.id === saved)) return saved;
  } catch { /* Storage may be disabled. */ }
  return "midnight";
}

function getToken() {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || sessionStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function useTeamLeadProjects() {
  const [state, setState] = useState({ loading: true, data: null, error: "", status: 0 });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt(n => n + 1), []);
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setState({ loading: false, data: null, error: "Please log in to continue.", status: 401 });
      return;
    }
    const controller = new AbortController();
    setState({ loading: true, data: null, error: "", status: 0 });
    (async () => {
      try {
        const response = await fetch(`${API_URL}/api/team-lead/my-projects`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          setState({ loading: false, data: null, error: result?.message || "Unable to load projects.", status: response.status });
          return;
        }
        if (!result || !Array.isArray(result.projects) || typeof result.isTeamLead !== "boolean") {
          throw new Error("The Team Lead API returned an unexpected response.");
        }
        setState({ loading: false, data: result, error: "", status: 200 });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({ loading: false, data: null, error: error.message || "Unable to connect to the backend.", status: 0 });
      }
    })();
    return () => controller.abort();
  }, [attempt]);
  return { ...state, retry };
}

// The User account can still be STUDENT. Only real project membership determines
// Team Lead access. HOD and Project Lead routes are handled by App.jsx first.
export function TeamLeadEntry({ fallback }) {
  const { loading, data, status, error, retry } = useTeamLeadProjects();
  if (status === 401) return <Navigate to="/login" replace />;
  if (loading) return <div className="tl-entry-status" role="status">Checking assigned projectsâ€¦</div>;
  if (error) return <div className="tl-entry-status"><p role="alert">{error}</p><div className="tl-entry-actions"><button onClick={retry}>Retry</button><Link to="/login">Back to login</Link></div>{fallback}</div>;
  if (data?.isTeamLead) return <Navigate to="/team-lead" replace />;
  return fallback;
}

function dateText(value) {
  if (!value) return "Not set";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "Not set" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
function progressOf(project) {
  const phases = project.phases || [];
  return phases.length ? Math.round(100 * phases.filter(phase => phase.is_completed).length / phases.length) : 0;
}
function Empty({ children }) {
  return <div className="tl-empty">{children}</div>;
}
function AnimatedNumber({ value, suffix = "" }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (value == null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return;
    }
    let frame;
    const start = performance.now();
    const animate = time => {
      const t = Math.min(1, (time - start) / 750);
      setDisplay(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span aria-label={value == null ? "Not available" : String(value) + suffix}>{value == null ? "â€”" : display.toLocaleString("en-IN") + suffix}</span>;
}
function Stat({ icon: Icon, title, value, tone, detail }) {
  return <div className={`tl-stat ${tone}`}><div className="tl-stat-label"><Icon size={16} /><span>{title}</span></div><div className="tl-stat-value"><AnimatedNumber value={value}/></div><small>{detail}</small></div>;
}
function Panel({ title, icon: Icon, children, className = "" }) {
  return <section className={`tl-panel ${className}`}><div className="tl-panel-head"><div className="tl-panel-icon"><Icon size={22} /></div><h3>{title}</h3></div>{children}</section>;
}
function ProgressBar({ value }) {
  return <div className="tl-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><div style={{ width: `${value}%` }} /></div>;
}
function ProjectCard({ project, onOpen }) {
  const phases = project.phases || [];
  return <article className="tl-card">
    <div className="tl-card-top"><span className="tl-project-id">{project.project_id}</span><span className="tl-badge">{project.status || "Not set"}</span></div>
    <h3>{project.project_name}</h3>
    {project.description && <p className="tl-project-description">{project.description}</p>}
    <div className="tl-progress-label"><span>Phase progress</span><strong>{progressOf(project)}%</strong></div>
    <ProgressBar value={progressOf(project)} />
    <div className="tl-card-footer"><span>{phases.filter(p => p.is_completed).length}/{phases.length} phases</span><span>{dateText(project.deadline)}</span></div>
    <button className="tl-button" onClick={onOpen}>View project <ChevronRight size={17} /></button>
  </article>;
}
function PhaseList({ project, onSaved }) {
  const [phaseName, setPhaseName] = useState("");
  const [deadline, setDeadline] = useState("");
  const [checkTitle, setCheckTitle] = useState("");
  const [openPhase, setOpenPhase] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const phases = project?.phases || [];

  async function save(data) {
    setBusy(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/tl/save`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          project_id: project.project_id,
          ...data,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.message || "Unable to save changes.");
      }

      onSaved?.();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addPhase(e) {
    e.preventDefault();
    if (!phaseName.trim()) return;

    const ok = await save({
      kind: "phase",
      items: [{ title: phaseName.trim(), deadline: deadline || null }],
    });

    if (ok) {
      setPhaseName("");
      setDeadline("");
    }
  }

  async function addChecklist(e, phaseId) {
    e.preventDefault();
    if (!checkTitle.trim()) return;

    const ok = await save({
      kind: "checklist",
      phaseId,
      items: [{ title: checkTitle.trim() }],
    });

    if (ok) setCheckTitle("");
  }

  async function togglePhase(phaseId) {
    await save({ kind: "phaseStatus", phaseId });
  }

  async function toggleCheck(phaseId, itemId) {
    await save({ kind: "checkStatus", phaseId, id: itemId });
  }

  return (
    <div className="tl-phase-manager">
      <form className="tl-phase-form" onSubmit={addPhase}>
        <h3>Add new phase</h3>
        <input
          className="tl-select"
          placeholder="Enter phase name"
          value={phaseName}
          onChange={e => setPhaseName(e.target.value)}
          maxLength={160}
          required
        />
        <label>
          Deadline
          <input
            className="tl-select"
            type="date"
            value={deadline}
            onChange={e => setDeadline(e.target.value)}
          />
        </label>
        <button className="tl-button" disabled={busy}>
          {busy ? "Saving..." : "Add Phase"}
        </button>
      </form>

      {error && <p className="tl-error" role="alert">{error}</p>}

      {!phases.length ? (
        <Empty>No phases have been created for this project.</Empty>
      ) : (
        <div className="tl-phase-list">
          {phases.map(phase => {
            const items = phase.checklists || [];
            const completed = items.filter(
              item => item.status === "Completed"
            ).length;

            return (
              <section key={phase.phase_id} className="tl-phase-row">
                <div>
                  <h3>{phase.phase_name}</h3>
                  <p>Deadline: {dateText(phase.deadline)}</p>
                  <p>
                    Checklist: {completed}/{items.length} completed
                  </p>
                  <button
                    className="tl-link"
                    type="button"
                    onClick={() =>
                      setOpenPhase(
                        openPhase === phase.phase_id ? null : phase.phase_id
                      )
                    }
                  >
                    {openPhase === phase.phase_id
                      ? "Hide checklist"
                      : "Manage checklist"}
                  </button>
                </div>

                <strong>
                  {phase.is_completed ? "Completed" : "In progress"}
                </strong>

                <button
                  className="tl-button"
                  type="button"
                  disabled={busy}
                  onClick={() => togglePhase(phase.phase_id)}
                >
                  {phase.is_completed ? "Reopen" : "Complete phase"}
                </button>

                {openPhase === phase.phase_id && (
                  <div className="tl-phase-checklist">
                    {items.map(item => (
                      <label key={item.id}>
                        <input
                          type="checkbox"
                          checked={item.status === "Completed"}
                          disabled={busy || phase.is_completed}
                          onChange={() =>
                            toggleCheck(phase.phase_id, item.id)
                          }
                        />
                        {item.title}
                      </label>
                    ))}

                    <form onSubmit={e => addChecklist(e, phase.phase_id)}>
                      <input
                        className="tl-select"
                        placeholder="New checklist item"
                        value={checkTitle}
                        onChange={e => setCheckTitle(e.target.value)}
                        maxLength={160}
                        required
                      />
                      <button className="tl-button" disabled={busy || phase.is_completed}>
                        Add checklist item
                      </button>
                    </form>
                    <PhaseSubmissionPanel project={project} phase={phase} />
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
function PhaseSubmissionPanel({ project, phase }) {
  const [rows, setRows] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [checklistId, setChecklistId] = useState("");
  const [busy, setBusy] = useState(false);
  const token = getToken();

  const load = async () => {
    try {
      const r = await fetch(`${API_URL}/api/tl/submissions/${project.project_id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const d = await r.json();
      if (r.ok) {
        setRows((d.submissions || []).filter(
          x => Number(x.phaseId) === Number(phase.phase_id)
        ));
      }
    } catch (err) {
      console.error("Submission loading failed", err);
    }
  };

  useEffect(() => {
    load();
  }, [project.project_id, phase.phase_id]);

  const submit = async e => {
    e.preventDefault();

    if (!file) return alert("Please select a file.");
    if (file.size > 3 * 1024 * 1024) return alert("Maximum file size is 3 MB.");

    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) {
      return alert("Only JPG, PNG, WEBP and PDF files are allowed.");
    }

    setBusy(true);
    try {
      const fileData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const r = await fetch(`${API_URL}/api/tl/submissions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          project_id: project.project_id,
          phaseId: phase.phase_id,
          checklistId: checklistId ? Number(checklistId) : null,
          title,
          description,
          fileName: file.name,
          fileData
        })
      });

      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Submission failed.");

      setTitle("");
      setDescription("");
      setFile(null);
      setChecklistId("");
      e.target.reset();
      await load();
      alert("Submission uploaded successfully!");
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const review = async (id, status) => {
    const feedback = window.prompt("Enter feedback (optional):") || "";
    try {
      const r = await fetch(`${API_URL}/api/tl/submissions/${id}/review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status, feedback })
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Review failed.");
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const checklistItems = phase.checklists || [];

  return (
    <div className="tl-submission-panel">
      <div className="tl-submission-heading">
        <div>
          <h4>File Submissions</h4>
          <p>Upload project documents and track review status.</p>
        </div>
        <span className="tl-submission-count">{rows.length} Files</span>
      </div>

      <form className="tl-submission-form" onSubmit={submit}>
        <input
          className="tl-select"
          placeholder="Submission title"
          value={title}
          onChange={e => setTitle(e.target.value)}
          maxLength={160}
          required
        />

        <textarea
          className="tl-select"
          placeholder="Describe your submission (optional)"
          value={description}
          onChange={e => setDescription(e.target.value)}
          maxLength={2000}
          rows={3}
        />

        <select
          className="tl-select"
          value={checklistId}
          onChange={e => setChecklistId(e.target.value)}
        >
          <option value="">Link to checklist (optional)</option>
          {checklistItems.map(item => (
            <option key={item.id} value={item.id}>{item.title}</option>
          ))}
        </select>

        <label className="tl-upload-area">
          <span className="tl-upload-icon">↑</span>
          <strong>{file ? file.name : "Choose PDF or Image"}</strong>
          <small>JPG, PNG, WEBP or PDF · Maximum 3 MB</small>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={e => setFile(e.target.files[0] || null)}
            required
          />
        </label>

        <button className="tl-button" disabled={busy || phase.is_completed}>
          {busy ? "Uploading..." : "Upload Submission"}
        </button>
      </form>

      <div className="tl-submission-list">
        <h4>Submission History</h4>
        {rows.length === 0 ? (
          <p className="tl-submission-empty">No submissions uploaded for this phase yet.</p>
        ) : rows.map(s => (
          <article className="tl-submission-card" key={s.id}>
            <div className="tl-submission-card-top">
              <strong>{s.title}</strong>
              <span className={`tl-submission-status ${s.status.toLowerCase()}`}>
                {s.status}
              </span>
            </div>
            {s.description && <p>{s.description}</p>}
            <small>{s.fileName || "Uploaded document"}</small>
            <div className="tl-submission-actions">
              {s.fileUrl && (
                <a href={s.fileUrl} target="_blank" rel="noreferrer">View / Download</a>
              )}
              {s.status === "Pending" && (
                <>
                  <button type="button" onClick={() => review(s.id, "Approved")}>Approve</button>
                  <button type="button" onClick={() => review(s.id, "Rejected")}>Reject</button>
                </>
              )}
            </div>
            {s.feedback && <p className="tl-submission-feedback">Feedback: {s.feedback}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}

function MemberList({ project }) {
  const members = project?.members || [];
  if (!members.length) return <Empty>No members are assigned to this project.</Empty>;
  return <div className="tl-member-list">{members.map(m => <article key={m.user.user_id} className="tl-member-row"><span className="tl-avatar">{(m.user.name || "?").slice(0, 1).toUpperCase()}</span><div><strong>{m.user.name}</strong><small>{m.user.usn || "USN not set"}</small></div><span className="tl-badge">{m.role.replaceAll("_", " ")}</span></article>)}</div>;
}

// Each plotted point counts existing phases at the same position across the
// selected projects. These are cumulative counts, not invented historical data.
function phaseSeries(projects) {
  const orders = projects.map(p => [...(p.phases || [])].sort((a,b) => (a.phase_order || 0) - (b.phase_order || 0) || a.phase_id - b.phase_id));
  const length = Math.max(0, ...orders.map(p => p.length));
  const buckets = Array.from({ length }, (_, i) => orders.reduce((acc, phases) => {
    if (phases[i]) { acc.total++; if (phases[i].is_completed) acc.done++; }
    return acc;
  }, { total: 0, done: 0 }));
  let total = 0, done = 0;
  return buckets.map((b, i) => ({ label: `Phase ${i + 1}`, total: total += b.total, done: done += b.done }));
}
function smoothPath(points) {
  return points.map((p,i) => {
    if (!i) return `M ${p.x} ${p.y}`;
    const prev = points[i-1], mid = (prev.x + p.x) / 2;
    return `C ${mid} ${prev.y}, ${mid} ${p.y}, ${p.x} ${p.y}`;
  }).join(" ");
}
function PhaseChart({ projects }) {
  const series = phaseSeries(projects);
  const [focus, setFocus] = useState(null);
  if (!series.length) return <Empty>Phase progress will appear when phases are created.</Empty>;
  const total = series[series.length-1].total;
  const done = series[series.length-1].done;
  const width = 640, height = 180, top = 16, bottom = 160;
  // Begin at zero so even a single phase has a meaningful line.
  const plotted = [{ total: 0, done: 0 }, ...series];
  const step = (width - 44) / (plotted.length-1);
  const points = key => plotted.map((d,i) => ({x: 22 + i*step, y: bottom - (bottom-top)*d[key]/total}));
  const all = points("total"), finished = points("done");
  // The striped band represents the actual gap between total and completed.
  const area = smoothPath(all) + " " + smoothPath([...finished].reverse()).replace(/^M /, "L ") + " Z";
  const activeIndex = focus == null ? null : Math.min(focus, series.length-1);
  const active = activeIndex == null ? null : series[activeIndex];
  return <>
    <div className="tl-chart-summary"><div><small>Total phases</small><strong><AnimatedNumber value={total}/></strong></div><div><small>Completed</small><strong className="tl-cyan"><AnimatedNumber value={done}/></strong></div><div><small>Remaining</small><strong className="tl-violet"><AnimatedNumber value={total-done}/></strong></div></div>
    <div className="tl-wave-chart">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`Cumulative phase counts: ${done} of ${total} completed`}>
        <defs>
          <linearGradient id="tl-wave-fill" x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--tl-cyan)" stopOpacity=".31"/><stop offset="1" stopColor="var(--tl-chart-end, #086dff)" stopOpacity=".015"/></linearGradient>
          <pattern id="tl-wave-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><line x1="0" x2="0" y1="0" y2="8" stroke="var(--tl-chart-hatch, #98efff)" strokeOpacity=".20" strokeWidth="2"/></pattern>
        </defs>
        {[0,1,2,3,4].map(i => <line key={i} x1="0" x2={width} y1={top+i*(bottom-top)/4} y2={top+i*(bottom-top)/4} className="tl-gridline"/>)}
        {series.map((_,i) => <rect key={i} x={22+i*step+4} y={top} width={Math.max(1,step-8)} height={bottom-top} rx="6" className={`tl-chart-slot ${activeIndex===i?"selected":""}`}/>)}
        <g className="tl-wave-draw">
          <path d={area} fill="url(#tl-wave-fill)"/><path d={area} fill="url(#tl-wave-hatch)"/>
          <path d={smoothPath(all)} className="tl-chart-line tl-line-total" pathLength="1"/>
          <path d={smoothPath(finished)} className="tl-chart-line tl-line-done" pathLength="1"/>
        </g>
        {active && <g><line x1={finished[activeIndex+1].x} x2={finished[activeIndex+1].x} y1={top} y2={bottom} className="tl-chart-cursor"/><circle cx={finished[activeIndex+1].x} cy={finished[activeIndex+1].y} r="5" fill="var(--tl-cyan)" stroke="var(--tl-card)" strokeWidth="2"/></g>}
      </svg>
      <div className="tl-chart-hitgrid">{series.map((s,i) => <button key={s.label} type="button" onMouseEnter={()=>setFocus(i)} onMouseLeave={()=>setFocus(null)} onFocus={()=>setFocus(i)} onBlur={()=>setFocus(null)} onClick={()=>setFocus(focus===i?null:i)} aria-label={`${s.label}: ${s.done} of ${s.total} cumulative phases completed`}/>)}</div>
      {active && <div className="tl-chart-tooltip"><b>{active.label} Â· cumulative</b><span>Completed {active.done} / {active.total}</span></div>}
    </div>
    <div className="tl-chart-axis">{series.map((s,i) => <span key={s.label}>{series.length<=8 || i===0 || i===series.length-1 || i%Math.ceil(series.length/7)===0 ? s.label : ""}</span>)}</div>
    <div className="tl-legend"><span><i/>Completed</span><span><i className="violet"/>Total</span><small>Cumulative by phase order</small></div>
  </>;
}
function PhaseGauge({ completed, total }) {
  const value = total ? Math.round(100 * completed / total) : null;
  const count = 49;
  return <div className="tl-gauge-wrap">
    <div className="tl-gauge" role="img" aria-label={value == null ? "No phases available" : `${value}% phases completed`}>
      <svg viewBox="0 0 260 157" aria-hidden="true">
        {Array.from({length:count},(_,i)=>{
          const angle = Math.PI + i * Math.PI/(count-1);
          const p = r => [130 + Math.cos(angle)*r, 128 + Math.sin(angle)*r];
          const [x1,y1]=p(96),[x2,y2]=p(i%6===0?119:112);
          const filled = value != null && (i+1)/count <= value/100;
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={filled?"tl-gauge-tick filled":"tl-gauge-tick"} style={{animationDelay:`${i*18}ms`}}/>
        })}
      </svg>
      <div className="tl-gauge-number"><strong><AnimatedNumber value={value} suffix="%"/></strong><small>Phase completion</small></div>
      <div className="tl-gauge-scale"><span>0%</span><span>100%</span></div>
    </div>
    <div className="tl-gauge-foot"><span><i/>Completed <b>{completed}</b></span><span><i className="violet"/>Remaining <b>{total-completed}</b></span></div>
  </div>;
}
function ProjectBars({ projects, onOpen }) {
  if (!projects.length) return <Empty>No assigned projects.</Empty>;
  const max = Math.max(1,...projects.map(p=>(p.phases || []).length));
  return <div className="tl-bars-scroll"><div className="tl-project-bars" style={{gridTemplateColumns:`repeat(${projects.length}, minmax(46px,1fr))`}}>{projects.map((p,i)=>{
    const phases=p.phases || [], done=phases.filter(q=>q.is_completed).length;
    return <button type="button" key={p.project_id} onClick={()=>onOpen(p)} title={`${p.project_name}: ${done}/${phases.length} phases`} aria-label={`${p.project_name}: ${done} of ${phases.length} phases, open project`} className="tl-project-bar">
      <div className="tl-bar-column"><div className="tl-bar-stack" style={{height:`${100*phases.length/max}%`,animationDelay:`${Math.min(i,10)*55}ms`}}><div className="tl-bar-pending" style={{flex:phases.length-done}}/><div className="tl-bar-complete" style={{flex:done}}/></div>{!phases.length && <div className="tl-bar-zero"/>}</div><strong>{done}/{phases.length}</strong><span>{p.project_name}</span>
    </button>
  })}</div></div>;
}
function OpenProjects({ projects, onOpen }) {
  const incomplete=projects.filter(p=>(p.phases || []).some(q=>!q.is_completed)).sort((a,b)=>(a.deadline?new Date(a.deadline).getTime():Infinity)-(b.deadline?new Date(b.deadline).getTime():Infinity));
  if (!incomplete.length) return <Empty>No incomplete phases in the selected projects.</Empty>;
  return <div className="tl-worklist"><div className="tl-table-heading"><span>Project</span><span>Remaining</span><span>Deadline</span></div>{incomplete.slice(0,5).map(p=><button type="button" className="tl-workrow" onClick={()=>onOpen(p)} key={p.project_id}><strong>{p.project_name}</strong><span className="tl-status-chip">{p.phases.filter(q=>!q.is_completed).length} phases</span><span>{dateText(p.deadline)}</span></button>)}</div>;
}
function Upcoming({ projects, onOpen }) {
  const next=[...projects].filter(p=>p.deadline && Number.isFinite(new Date(p.deadline).getTime()) && new Date(p.deadline).getTime()>=new Date().setHours(0,0,0,0)).sort((a,b)=>new Date(a.deadline)-new Date(b.deadline))[0];
  return <div className="tl-upcoming"><div className="tl-next-icon"><CalendarClock size={29}/></div>{next?<><small>Next project deadline</small><strong>{next.project_name}</strong><time dateTime={next.deadline}>{dateText(next.deadline)}</time><button className="tl-button" onClick={()=>onOpen(next)}>Open project <ArrowUpRight size={15}/></button></>:<><strong>No upcoming deadline</strong><small>Project deadlines will appear here once set.</small></>}</div>;
}
export default function TeamLeadDashboard() {
  const navigate = useNavigate();
  const { loading, data, error, status, retry } = useTeamLeadProjects();
  const user = getUser();
  const [theme, setTheme] = useState(readDashboardTheme);
  const themeIndex = TEAM_LEAD_THEMES.findIndex(mode => mode.id === theme);
  const currentTheme = TEAM_LEAD_THEMES[themeIndex];
  const nextTheme = TEAM_LEAD_THEMES[(themeIndex + 1) % TEAM_LEAD_THEMES.length];
  const ThemeIcon = currentTheme.icon;
  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* Continue without persistence. */ }
  }, [theme]);
  const [page, setPage] = useState("Dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [overviewId, setOverviewId] = useState("");
  const projects = data?.projects || [];
  const selected = projects.find(p => p.project_id === selectedId) || projects[0];
  const overviewProjects = overviewId ? projects.filter(p => p.project_id === overviewId) : projects;
  const totalPhases = overviewProjects.reduce((sum, p) => sum + (p.phases || []).length, 0);
  const completedPhases = overviewProjects.reduce((sum, p) => sum + (p.phases || []).filter(x => x.is_completed).length, 0);
  const teamCount = new Set(overviewProjects.flatMap(p => (p.members || []).filter(m => m.role === "TEAM_MEMBER").map(m => m.user.user_id))).size;
  const deadlines = useMemo(() => [...(data?.projects || [])].filter(p => p.deadline).sort((a, b) => new Date(a.deadline) - new Date(b.deadline)), [data]);
  function logout() {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    localStorage.removeItem("user");
    sessionStorage.removeItem("user");
    navigate("/login", { replace: true });
  }
  function showProject(project, next = "Project Phases") {
    setSelectedId(project.project_id);
    setPage(next);
  }
  if (status === 401 || !getToken()) return <Navigate to="/login" replace />;
  if (!loading && !error && !data?.isTeamLead) return <div className="tl-entry-status"><h2>No Team Lead assignment</h2><p>Your account must be assigned as Team Lead by the Project Lead.</p><Link to="/dashboard">Return to dashboard</Link></div>;

  const projectPicker = projects.length > 0 && <label className="tl-select-label">Project<select className="tl-select" value={selected?.project_id || ""} onChange={e => setSelectedId(e.target.value)}>{projects.map(p => <option key={p.project_id} value={p.project_id}>{p.project_name}</option>)}</select></label>;
  const projectCards = projects.length ? <div className="tl-grid">{projects.map(p => <ProjectCard key={p.project_id} project={p} onOpen={() => showProject(p)} />)}</div> : <Empty>No assigned projects.</Empty>;
  const deadlineRows = deadlines.length ? <div className="tl-deadline-list">{deadlines.map(p => <button key={p.project_id} className="tl-deadline-row" onClick={() => showProject(p)}><CalendarDays size={20}/><span><strong>{p.project_name}</strong><small>{p.project_id}</small></span><time dateTime={p.deadline}>{dateText(p.deadline)}</time><ChevronRight size={17}/></button>)}</div> : <Empty>No project deadlines have been set.</Empty>;

  return <div className={`tl-app ${collapsed ? "tl-collapsed" : ""}`} data-tl-theme={theme}>
    <aside className="tl-sidebar">
      <div className="tl-brand"><div className="tl-brand-mark">N</div><strong>nexus<span>.</span><small>ERP</small></strong></div>
      <nav className="tl-nav" aria-label="Team Lead navigation">
        {pages.map(([name, Icon]) => <button className={`tl-nav-item ${page === name ? "active" : ""}`} key={name} aria-current={page === name ? "page" : undefined} title={name} onClick={() => setPage(name)}><Icon size={21} /><span>{name}</span></button>)}
      </nav>
      <div className="tl-side-bottom"><button className="tl-nav-item" onClick={logout} title="Log out"><LogOut size={21}/><span>Log out</span></button></div>
    </aside>
    <main className="tl-main">
      <header className="tl-header">
        <div className="tl-header-title"><button className="tl-icon-button" onClick={() => setCollapsed(x => !x)} aria-label="Toggle navigation" aria-expanded={!collapsed}><Menu size={24}/></button><div><h2>{page}</h2><small>Team Lead</small></div></div>
        <div className="tl-header-user"><button type="button" className="tl-theme-toggle" onClick={() => setTheme(nextTheme.id)} aria-label={`Colour mode: ${currentTheme.label}. Switch to ${nextTheme.label}`} title={`Switch to ${nextTheme.label}`}><ThemeIcon size={17}/><span>{currentTheme.label}</span></button><button className="tl-icon-button" onClick={retry} aria-label="Refresh data" disabled={loading}><RefreshCw size={20}/></button><span className="tl-avatar">{(user?.name || "T").slice(0,1).toUpperCase()}</span><strong>{user?.name || "Team Lead"}</strong></div>
      </header>
      <div className="tl-content">
        {loading ? <div className="tl-empty" role="status">Loading your assigned projectsâ€¦</div>
        : error ? <div className="tl-error" role="alert"><span>{error}</span><button className="tl-button" onClick={retry}>Retry</button></div>
        : page === "Dashboard" ? <>
         <section className="tl-hero tl-nexus-hero">
  <div className="tl-hero-content">
    <span className="tl-hero-label">TEAM WORKSPACE</span>
    <h1>Welcome Back, <span>{user?.name || "Team Lead"}!</span></h1>
    <p>Manage your projects, track progress and lead your team.</p>
  </div>

  <div className="tl-hero-art">
    <img
      src="/images/team-collaboration-3d.png"
      alt="Team collaborating around a laptop"
    />
  </div>
</section>
          <div className="tl-overview-toolbar"><h2>Project overview</h2><label>Show <select aria-label="Filter overview by project" value={overviewId} onChange={e=>setOverviewId(e.target.value)}><option value="">All projects</option>{projects.map(p=><option key={p.project_id} value={p.project_id}>{p.project_name}</option>)}</select></label></div>

          <div className="tl-stats">
            <Stat icon={FolderOpen} title="Assigned projects" value={overviewProjects.length} tone="cyan" detail="Your project portfolio"/>
            <Stat icon={Users} title="Team members" value={teamCount} tone="purple" detail="Unique team members"/>
            <Stat icon={Layers} title="Total phases" value={totalPhases} tone="blue" detail="Across selected projects"/>
            <Stat icon={Activity} title="Completed phases" value={completedPhases} tone="mint" detail={totalPhases ? `${Math.round(completedPhases*100/totalPhases)}% of phases` : "No phases yet"}/>
          </div>
          <div className="tl-charts-top">
            <Panel title="Phase progress" icon={ChartNoAxesCombined} className="tl-wave-panel"><PhaseChart key={overviewId} projects={overviewProjects}/></Panel>
            <Panel title="Overall completion" icon={Gauge} className="tl-gauge-panel"><PhaseGauge completed={completedPhases} total={totalPhases}/></Panel>
          </div>
          <div className="tl-charts-bottom">
            <Panel title="Project pipeline" icon={ChartColumn} className="tl-bars-panel"><ProjectBars projects={overviewProjects} onOpen={showProject}/><div className="tl-legend"><span><i/>Completed</span><span><i className="violet"/>Remaining</span></div></Panel>
            <Panel title="Needs attention" icon={Clock3} className="tl-work-panel"><OpenProjects projects={overviewProjects} onOpen={showProject}/><button className="tl-link" onClick={()=>setPage("My Projects")}>View all projects <ChevronRight size={16}/></button></Panel>
            <Panel title="Upcoming" icon={CalendarDays} className="tl-next-panel"><Upcoming projects={overviewProjects} onOpen={showProject}/></Panel>
          </div>
        </> : page === "My Projects" ? <><h2>Assigned projects</h2>{projectCards}</>
        : page === "Project Phases" ? <><h2>Project phases</h2>{projectPicker}{selected ? <Panel title={selected.project_name} icon={Layers}><div className="tl-progress-label"><span>Overall completion</span><strong>{progressOf(selected)}%</strong></div><ProgressBar value={progressOf(selected)}/><PhaseList project={selected} onSaved={retry}/></Panel> : <Empty>No project selected.</Empty>}</>
        : page === "Team Members" ? <><h2>Team members</h2>{projectPicker}<Panel title={selected?.project_name || "Project team"} icon={Users}><MemberList project={selected}/></Panel></>
        : page === "Deadlines" ? <Panel title="Project deadlines" icon={CalendarDays}>{deadlineRows}</Panel>
        : <Panel title="My profile" icon={UserRound}><dl className="tl-profile"><dt>Name</dt><dd>{user?.name || "Not set"}</dd><dt>USN</dt><dd>{user?.usn || "Not set"}</dd><dt>Email</dt><dd>{user?.email || "Not set"}</dd><dt>Project role</dt><dd>Team Lead</dd></dl></Panel>}
      </div>
    </main>
  </div>;
}
