import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../css/CreateProject.css";
import { API_URL } from "../../api.js";
export default function CreateProject() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [projects, setProjects] = useState([]);
  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      setUser(JSON.parse(localStorage.getItem("user") || sessionStorage.getItem("user") || "null"));
    } catch {
      setUser(null);
    }
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) return;
    fetch(`${API_URL}/api/project-lead/my-projects`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async response => {
        if (!response.ok) return;
        const data = await response.json();
        setProjects(data.projects || []);
      })
      .catch(() => {});
  }, []);

  const activeProjects = projects.filter(project => (project.status || "ACTIVE").toLowerCase() === "active").length;
  const completedProjects = projects.filter(project => (project.status || "").toLowerCase() === "completed").length;
  const pendingPhases = projects
    .filter(project => (project.status || "ACTIVE").toLowerCase() !== "completed")
    .flatMap(project => project.phases || [])
    .filter(phase => !phase.is_completed).length;
  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const token = localStorage.getItem("token") || sessionStorage.getItem("token");
      if (!token) {
        navigate("/login", { replace: true });
        return;
      }
      const response = await fetch(`${API_URL}/api/project-lead/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: name.trim(),
          projectId: projectId.trim(),
          deadline
        })
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message || "Could not create the project.");
        return;
      }
      navigate("/project-lead/dashboard", {
        state: {
          created: true
        }
      });
    } catch (err) {
      console.error("Create project:", err);
      setError("Unable to connect to the backend.");
    } finally {
      setSaving(false);
    }
  }
  return <main className="create-project-page cp-reference-page">
      <header className="cp-reference-heading"><div><span>GOOD MORNING, {(user?.name?.split(/\s+/)[0] || "PROJECT LEAD").toUpperCase()}</span><h1>Create a project</h1><p>Set up your next project and bring your team’s work into one place.</p></div><button type="button" onClick={() => navigate("/project-lead/projects")}>View projects <span aria-hidden="true">→</span></button></header>

      <section className="cp-summary-stats" aria-label="Project summary">
        <article className="is-highlighted"><small>Assigned projects</small><strong>{String(projects.length).padStart(2, "0")}</strong><span>Projects in your workspace</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 19 25 12 44 12 62 6 78 10 98 3" /></svg></article>
        <article><small>Active projects</small><strong>{String(activeProjects).padStart(2, "0")}</strong><span>Currently underway</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 18 24 12 43 12 63 7 78 11 98 4" /></svg></article>
        <article><small>Completed projects</small><strong>{String(completedProjects).padStart(2, "0")}</strong><span>Successfully delivered</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 19 25 12 44 12 62 6 78 10 98 3" /></svg></article>
        <article><small>Pending phases</small><strong>{String(pendingPhases).padStart(2, "0")}</strong><span>Work left across projects</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 18 24 12 43 12 63 7 78 11 98 4" /></svg></article>
      </section>

      <div className="cp-create-layout">
      <section className="cp-card">
        <div className="cp-form-heading"><span className="cp-form-icon" aria-hidden="true">＋</span><div><p className="cp-eyebrow">NEW PROJECT</p><h2>Project details</h2><p className="cp-intro">Enter the details to add a new project to your workspace.</p></div></div>
        <form onSubmit={handleSubmit}>
          <div className="cp-field"><label htmlFor="project-name">Project name</label><input id="project-name" value={name} onChange={e => setName(e.target.value)} required maxLength={150} placeholder="e.g. Campus Resource Portal" /></div>
          <div className="cp-field"><label htmlFor="project-id">Project ID</label><input id="project-id" value={projectId} onChange={e => setProjectId(e.target.value)} required maxLength={80} placeholder="e.g. ERP-2026-01" /></div>
          <div className="cp-field cp-field-wide"><label htmlFor="project-deadline">Deadline</label><input id="project-deadline" type="date" value={deadline} onChange={e => setDeadline(e.target.value)} required /></div>
          {error && <p className="cp-error" role="alert">{error}</p>}
          <div className="cp-actions cp-field-wide">
            <button type="button" className="cp-cancel" onClick={() => navigate("/project-lead/dashboard")}>Cancel</button>
            <button type="submit" className="cp-submit" disabled={saving}>{saving ? "Creating…" : "Create Project"}</button>
          </div>
        </form>
      </section>
      <aside className="cp-setup-panel"><span className="cp-setup-eyebrow">PROJECT SETUP</span><h2>Start with a clear plan</h2><p>Your project will appear in your workspace as soon as it’s created.</p><div className="cp-setup-divider" /><div className="cp-setup-step"><span>01</span><div><strong>Give it a clear name</strong><small>Use a title your team can recognize.</small></div></div><div className="cp-setup-step"><span>02</span><div><strong>Choose a unique ID</strong><small>This identifies the project across your workspace.</small></div></div><div className="cp-setup-step"><span>03</span><div><strong>Set a realistic deadline</strong><small>You can add phases and milestones after creation.</small></div></div><div className="cp-setup-note"><span aria-hidden="true">✦</span><p>Once created, you can assign team members and track progress from the project page.</p></div></aside>
      </div>
    </main>;
}
