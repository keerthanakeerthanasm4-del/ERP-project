import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Pencil, Plus, X } from "lucide-react";
import "../css/ProjectLeadSections.css";
import { API_URL as API } from "../../api.js";

const emptyProject = { name: "", projectId: "", description: "", deadline: "" };

function useProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    async function loadProjects() {
      try {
        const response = await fetch(`${API}/api/project-lead/my-projects`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load projects.");
        setProjects(Array.isArray(data.projects) ? data.projects : []);
      } catch (requestError) {
        setError(requestError.message || "Unable to connect to the backend.");
      } finally {
        setLoading(false);
      }
    }

    loadProjects();
  }, [navigate]);

  return { projects, setProjects, loading, error, navigate };
}

export function ProjectLeadProjects() {
  const { projects, setProjects, loading, error, navigate } = useProjects();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [projectDraft, setProjectDraft] = useState(emptyProject);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createMessage, setCreateMessage] = useState("");
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [editDraft, setEditDraft] = useState({ projectId: "", deadline: "", status: "ACTIVE" });
  const [editError, setEditError] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  async function createProject(event) {
    event.preventDefault();
    setSaving(true);
    setCreateError("");
    setCreateMessage("");

    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    try {
      const response = await fetch(`${API}/api/project-lead/projects`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: projectDraft.name.trim(),
          projectId: projectDraft.projectId.trim(),
          description: projectDraft.description.trim(),
          deadline: projectDraft.deadline || null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to create project.");

      setProjects(current => [data.project, ...current]);
      setProjectDraft(emptyProject);
      setShowCreateForm(false);
      setCreateMessage(data.message || "Project created successfully.");
    } catch (requestError) {
      setCreateError(requestError.message || "Unable to connect to the backend.");
    } finally {
      setSaving(false);
    }
  }

  function startEditing(project) {
    setEditingProjectId(project.project_id);
    setEditDraft({
      projectId: project.project_id,
      deadline: project.deadline ? new Date(project.deadline).toISOString().slice(0, 10) : "",
      status: project.status || "ACTIVE",
    });
    setEditError("");
  }

  async function updateProject(event, currentProjectId) {
    event.preventDefault();
    setEditSaving(true);
    setEditError("");
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    try {
      const response = await fetch(`${API}/api/project-lead/projects/${encodeURIComponent(currentProjectId)}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(editDraft),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update project details.");
      setProjects(current => current.map(project => project.project_id === currentProjectId ? { ...project, ...data.project } : project));
      setEditingProjectId(null);
      setCreateMessage(data.message || "Project details updated.");
    } catch (requestError) {
      setEditError(requestError.message || "Unable to connect to the backend.");
    } finally {
      setEditSaving(false);
    }
  }

  return (
    <main className="pl-feature-page">
      <div className="pl-feature-heading">
        <div>
          <span>YOUR WORK</span>
          <h1>Projects</h1>
          <p>Projects assigned to your Project Lead account.</p>
        </div>
        <button type="button" onClick={() => { setShowCreateForm(open => !open); setCreateError(""); setCreateMessage(""); }}>
          {showCreateForm ? <X size={17} /> : <Plus size={17} />}
          {showCreateForm ? "Close" : "New project"}
        </button>
      </div>

      {createMessage && <p className="pl-project-create-message" role="status">{createMessage}</p>}

      {showCreateForm && (
        <form className="pl-project-create-panel" onSubmit={createProject}>
          <div className="pl-project-create-heading">
            <div><span>PROJECT SETUP</span><h2>Create a project</h2></div>
            <p>The project will be created in your department and assigned to your Project Lead account.</p>
          </div>
          <div className="pl-project-create-fields">
            <label>
              Project name
              <input required maxLength={120} value={projectDraft.name} onChange={event => setProjectDraft(current => ({ ...current, name: event.target.value }))} placeholder="Enter project name" />
            </label>
            <label>
              Project ID
              <input required maxLength={64} value={projectDraft.projectId} onChange={event => setProjectDraft(current => ({ ...current, projectId: event.target.value }))} placeholder="For example, CSE-2026-01" />
            </label>
            <label className="is-wide">
              Description
              <textarea maxLength={2000} rows={3} value={projectDraft.description} onChange={event => setProjectDraft(current => ({ ...current, description: event.target.value }))} placeholder="What is this project about?" />
            </label>
            <label>
              Deadline
              <input type="date" value={projectDraft.deadline} onChange={event => setProjectDraft(current => ({ ...current, deadline: event.target.value }))} />
            </label>
          </div>
          {createError && <p className="pl-project-create-error" role="alert">{createError}</p>}
          <div className="pl-project-create-actions">
            <button type="button" className="pl-project-create-cancel" onClick={() => { setShowCreateForm(false); setCreateError(""); }} disabled={saving}>Cancel</button>
            <button type="submit" className="pl-project-create-submit" disabled={saving}>{saving ? "Creating…" : "Create project"}</button>
          </div>
        </form>
      )}

      {loading ? <p className="pl-section-state">Loading projects…</p> : error ? <p className="pl-section-state is-error">{error}</p> : projects.length === 0 ? <p className="pl-section-state">No projects are assigned to you yet.</p> : (
        <div className="pl-section-project-grid">
          {projects.map(project => (
            <article className="pl-section-project" key={project.project_id}>
              <div className="pl-section-project-top"><span className="pl-project-symbol">▤</span><span className="pl-section-status">{project.status || "ACTIVE"}</span></div>
              <h2>{project.project_name}</h2>
              <p className="pl-section-id">Project ID: <b>{project.project_id}</b></p>
              <div className="pl-section-detail"><span>Deadline</span><b>{project.deadline ? new Date(project.deadline).toLocaleDateString() : "Not set"}</b></div>
              <div className="pl-section-detail"><span>Assigned users</span><b>{(project.members || []).length}</b></div>
              {editingProjectId === project.project_id ? (
                <form className="pl-project-edit-form" onSubmit={event => updateProject(event, project.project_id)}>
                  <label>Project ID<input required maxLength={64} value={editDraft.projectId} onChange={event => setEditDraft(current => ({ ...current, projectId: event.target.value }))} /></label>
                  <label>Deadline<input type="date" value={editDraft.deadline} onChange={event => setEditDraft(current => ({ ...current, deadline: event.target.value }))} /></label>
                  <label>Status<select value={editDraft.status} onChange={event => setEditDraft(current => ({ ...current, status: event.target.value }))}><option value="ACTIVE">Active</option><option value="ON_HOLD">On hold</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select></label>
                  {editError && <p className="pl-project-edit-error" role="alert">{editError}</p>}
                  <div className="pl-project-edit-actions"><button type="button" onClick={() => { setEditingProjectId(null); setEditError(""); }} disabled={editSaving}><X size={15} />Cancel</button><button type="submit" disabled={editSaving}><Check size={15} />{editSaving ? "Saving…" : "Save details"}</button></div>
                </form>
              ) : <button className="pl-section-edit" type="button" onClick={() => startEditing(project)}><Pencil size={15} />Edit project details</button>}
              <button className="pl-section-view" onClick={() => navigate(`/project-lead/projects/${encodeURIComponent(project.project_id)}`)}>View project →</button>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
