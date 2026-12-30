import { TeamMemberHeader, TeamMemberSidebar, useTeamMemberSidebar, useTeamMemberTheme } from "./Home.jsx";
import { useEffect, useRef, useState } from "react";
import { CalendarDays, ClipboardList, Eye, FileText, Settings, X } from "lucide-react";
import { API_URL } from "../api.js";
import "./SubmissionHistory.css";

function HistoryArtwork() {
  return (
    <svg className="sh-art" viewBox="0 0 700 210" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sh-board" x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--sh-art-light)"/><stop offset=".5" stopColor="var(--sh-art-mid)"/><stop offset="1" stopColor="var(--sh-art-deep)"/></linearGradient>
        <linearGradient id="sh-paper" x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--sh-art-light)"/><stop offset="1" stopColor="var(--sh-art-blue)"/></linearGradient>
        <linearGradient id="sh-wave"><stop stopColor="var(--sh-art-blue)" stopOpacity="0"/><stop offset=".4" stopColor="var(--sh-art-lavender)"/><stop offset=".72" stopColor="var(--sh-accent)"/><stop offset="1" stopColor="var(--sh-art-lavender)" stopOpacity=".1"/></linearGradient>
        <filter id="sh-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
      </defs>
      <g className="sh-ribbon" stroke="url(#sh-wave)" strokeWidth="1">
        {[-4,-2,0,2,4].map(offset => <path key={offset} d={`M-20 ${175+offset} C120 ${135+offset} 192 ${205+offset} 320 ${171+offset} S535 ${63+offset} 710 ${95+offset}`} opacity=".55"/>)}
      </g>
      <path className="sh-traveller" d="M-20 175 C120 135 192 205 320 171 S535 63 710 95" stroke="var(--sh-spark)" strokeWidth="2" pathLength="100"/>
      <g className="sh-orbit" stroke="url(#sh-wave)" strokeWidth="1.5">
        <path d="M-20 175 C120 135 192 205 320 171 S535 63 710 95"/>
        <ellipse cx="450" cy="139" rx="206" ry="32" transform="rotate(-12 450 139)"/>
        <path d="M70 184 Q260 138 430 167 T710 100" opacity=".35"/>
      </g>
      <path className="sh-wave-glow" d="M-20 175 C120 135 192 205 320 171 S535 63 710 95" stroke="url(#sh-wave)" strokeWidth="5" filter="url(#sh-glow)"/>
      <g className="sh-board-float">
        <g transform="translate(328 24) rotate(-10 55 76)">
          <rect x="4" y="7" width="103" height="145" rx="13" fill="var(--sh-art-deep)"/>
          <rect width="103" height="145" rx="13" fill="url(#sh-board)"/>
          <rect x="27" y="-7" width="48" height="18" rx="6" fill="var(--sh-art-mid)"/>
          {[33, 69, 105].map(y => <g key={y}>
            <rect x="15" y={y} width="21" height="21" rx="4" fill="var(--sh-art-check)"/>
            <path d={`M19 ${y+10} l5 5 9 -11`} stroke="var(--sh-art-light)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
            <path d={`M47 ${y+5} h39 M47 ${y+15} h29`} stroke="var(--sh-art-ink)" strokeWidth="4" strokeLinecap="round"/>
          </g>)}
        </g>
      </g>
      <g className="sh-plane"><path d="M150 132 L231 107 190 158 180 140Z" fill="url(#sh-paper)"/><path d="M180 140 L231 107 190 149 190 158Z" fill="var(--sh-art-deep)"/></g>
      <g className="sh-clock" transform="translate(536 76)">
        <circle r="23" fill="var(--sh-art-deep)"/><circle r="19" fill="url(#sh-board)"/>
        <g className="sh-clock-hand"><path d="M0 -12 V0 L8 5" stroke="var(--sh-art-ink)" strokeWidth="3" strokeLinecap="round"/></g>
      </g>
      <g className="sh-folder" transform="translate(630 111)">
        <path d="M0 5 Q0 0 6 0 H18 L24 6 H44 Q48 6 48 12 V30 H0Z" fill="var(--sh-art-mid)"/>
        <path d="M0 12 H48 L43 33 H4Z" fill="url(#sh-paper)"/>
      </g>
      {[[95,47],[195,75],[278,31],[458,30],[604,55],[665,160],[258,186]].map(([x,y],i) =>
        <path key={x} className="sh-star" style={{ animationDelay: `${i * -.43}s` }} d={`M${x} ${y-5} Q${x+1} ${y} ${x+5} ${y} Q${x+1} ${y+1} ${x} ${y+5} Q${x-1} ${y+1} ${x-5} ${y} Q${x-1} ${y} ${x} ${y-5}Z`} fill="var(--sh-spark)"/>
      )}
    </svg>
  );
}

function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function token() {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
}

export function TeamMemberPageLayout({ active, children }) {
  const [collapsed, toggleSidebar] = useTeamMemberSidebar();
  const [theme, cycleTheme] = useTeamMemberTheme();
  return (
    <div className={"tm-dashboard" + (collapsed ? " tm-collapsed" : "")} data-theme={theme}>
      <TeamMemberSidebar active={active} collapsed={collapsed} onToggle={toggleSidebar}/>
      <main className="tm-main">
        <TeamMemberHeader theme={theme} onToggleTheme={cycleTheme}/>
        {children}
      </main>
    </div>
  );
}

export default function SubmissionHistory() {
  const [tasks, setTasks] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef(null);
  const triggerRef = useRef(null);
  const selected = tasks.find(task => task.individualTaskId === selectedId);
  const close = () => { setSelectedId(null); setFile(null); setNote(""); setEditing(false); setError(""); };

  async function refresh() {
    const auth = token();
    if (!auth) { setError("Sign in to view submissions."); setLoading(false); return; }
    try {
      const response = await fetch(API_URL + "/api/team-member/submission-history", {
        headers: { Authorization: "Bearer " + auth }
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Unable to load submissions.");
      setTasks(data.tasks);
      setError("");
    } catch (err) { setError(err.message || "Unable to load submissions."); }
    finally { setLoading(false); }
  }

  async function loadTaskHistory(taskId) {
    const auth = token();
    if (!auth) { setError("Sign in to view submissions."); return; }
    try {
      const response = await fetch(API_URL + "/api/team-member/tasks/" + taskId + "/submission-history", {
        headers: { Authorization: "Bearer " + auth }
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Unable to load task history.");
      setTasks(current => current.map(task => task.individualTaskId === taskId
        ? { ...task, submissions: data.submissions } : task));
      setError("");
    } catch (err) { setError(err.message || "Unable to load task history."); }
  }

  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (selectedId === null) return;
    closeRef.current?.focus();
    const onKey = event => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); triggerRef.current?.focus(); };
  }, [selectedId]);

  async function submitFile() {
    if (!file || !selected) { setError("Choose a file to resubmit."); return; }
    if (file.size > 3 * 1024 * 1024) { setError("File must be 3 MB or smaller."); return; }
    setSaving(true);
    try {
      const fileData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const response = await fetch(API_URL + "/api/team-member/tasks/" + selected.individualTaskId + "/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token() },
        body: JSON.stringify({ fileName: file.name, fileType: file.type, fileData, description: note })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Unable to resubmit.");
      setFile(null); setNote(""); setEditing(false);
      await refresh();
    } catch (err) { setError(err.message || "Unable to resubmit."); }
    finally { setSaving(false); }
  }

  return <TeamMemberPageLayout active="Submission History"><section className="submission-history-page">
    <div className="sh-hero">
      <div className="sh-heading"><h1>Submission History</h1><p>Track your previous task submissions.</p><span className="sh-underline"/></div>
      <HistoryArtwork/>
    </div>
    <div className="sh-section-heading"><h2>My Submissions</h2><span><FileText size={19}/>{tasks.reduce((n, t) => n + t.submissions.length, 0)} Submissions</span></div>
    {error && !selected && <p role="alert">{error} <button className="sh-view" onClick={refresh}>Retry</button></p>}
    <div className="sh-table-wrap">
      <table className="sh-table">
        <thead><tr>
          <th><ClipboardList size={20}/>Task Name</th>
          <th><CalendarDays size={20}/>Submission Date</th>
          <th><Settings size={19}/>Action</th>
        </tr></thead>
        <tbody>{tasks.map(task => <tr key={task.individualTaskId}>
          <td>{task.title}</td><td>{dateLabel(task.submissions[0]?.submittedAt)}</td>
          <td><button type="button" className="sh-view" onClick={event => {
            triggerRef.current = event.currentTarget; setSelectedId(task.individualTaskId); setError("");
            void loadTaskHistory(task.individualTaskId);
          }}><Eye size={17}/>View</button></td>
        </tr>)}</tbody>
      </table>
      {!tasks.length && <p className="sh-empty">{loading ? "Loading submissions…" : "No submissions yet."}</p>}
    </div>
    {selected && <div className="sh-overlay" onClick={close}>
      <div className="sh-dialog" role="dialog" aria-modal="true" aria-labelledby="sh-dialog-title" onClick={event => event.stopPropagation()}>
        <button type="button" ref={closeRef} className="sh-close" aria-label="Close submission" onClick={close}><X size={20}/></button>
        <h2 id="sh-dialog-title">Submission details</h2>
        <p><strong>Project name</strong> · {selected.projectName}</p>
        <p><strong>Task name</strong> · {selected.title}</p>
        <div className="sh-dialog-actions">
          <button className="sh-view" type="button" onClick={() => void loadTaskHistory(selected.individualTaskId)}>Refresh remarks</button>
          <button className="sh-view" type="button" onClick={() => { setEditing(!editing); setError(""); }}>Resubmit</button>
        </div>
        {editing && <div className="sh-upload">
          <label>Updated file (up to 3 MB)<input type="file" onChange={event => setFile(event.target.files?.[0] || null)}/></label>
          <label>Changes made<textarea value={note} onChange={event => setNote(event.target.value)} maxLength={2000}/></label>
          <button type="button" className="sh-view" disabled={saving} onClick={submitFile}>{saving ? "Saving…" : "Submit new version"}</button>
        </div>}
        {error && <p role="alert">{error}</p>}
        <h3>Submission history</h3>
        {selected.submissions.map((submission, index) => <article className="sh-version" key={submission.submissionId}>
          <h4>Version {selected.submissions.length - index} · {dateLabel(submission.submittedAt)}</h4>
          <p><strong>Status</strong> · {submission.status.replaceAll("_", " ")}</p>
          {submission.description && <p><strong>Changes made</strong> · {submission.description}</p>}
          {submission.files.map(item => <p key={item.fileId}><strong>File</strong> · {item.fileUrl ? <a href={item.fileUrl} download={item.fileName}>{item.fileName}</a> : item.fileName}</p>)}
          <strong>Reviewer remarks</strong>
          {submission.reviews.length ? submission.reviews.map(review => <p className="sh-remark" key={review.reviewId}>
            {review.reviewerUser?.name || review.reviewerPL?.name || review.reviewerRole} · {dateLabel(review.reviewedAt)}<br/>
            {review.feedback || "No remark provided."}
          </p>) : <p>Awaiting review.</p>}
        </article>)}
      </div>
    </div>}
  </section></TeamMemberPageLayout>;
}
