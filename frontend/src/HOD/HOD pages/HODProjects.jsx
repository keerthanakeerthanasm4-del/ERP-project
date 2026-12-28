import { useCallback, useState, useEffect } from "react";
import { API_URL } from "../../api.js";

function HODProjects({ initialProjectId, onInitialProjectOpened }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selectedProject, setSelectedProject] = useState(null);
  const [teamOpen, setTeamOpen] = useState(false);
  useEffect(() => {
    if (!initialProjectId || loading) return;
    const project = projects.find(item => String(item.project_id) === String(initialProjectId));
    if (project) setSelectedProject(project);
    onInitialProjectOpened?.();
  }, [initialProjectId, loading, projects, onInitialProjectOpened]);
  const projectStatusCounts = projects.reduce((counts, project) => {
    const status = String(project.status || "ACTIVE").toUpperCase().replace(/[ -]/g, "_");
    const key = status === "ON_HOLD" ? "onHold" : status === "COMPLETED" ? "completed" : status === "CANCELLED" ? "cancelled" : "active";
    counts[key] += 1;
    return counts;
  }, { active: 0, onHold: 0, completed: 0, cancelled: 0 });
  const totalProjects = projects.length;
  const statusAngle = (count) => totalProjects ? count / totalProjects * 360 : 0;
  const donutStyle = { background: totalProjects
    ? `conic-gradient(var(--hod-chart-active) 0deg ${statusAngle(projectStatusCounts.active)}deg, var(--hod-chart-hold) ${statusAngle(projectStatusCounts.active)}deg ${statusAngle(projectStatusCounts.active + projectStatusCounts.onHold)}deg, var(--hod-chart-completed) ${statusAngle(projectStatusCounts.active + projectStatusCounts.onHold)}deg ${statusAngle(projectStatusCounts.active + projectStatusCounts.onHold + projectStatusCounts.completed)}deg, var(--hod-chart-cancelled) ${statusAngle(projectStatusCounts.active + projectStatusCounts.onHold + projectStatusCounts.completed)}deg 360deg)`
    : "conic-gradient(#B8C0C8 0deg 360deg)" };
  const fetchProjects = useCallback(async () => {
    try {
      const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/hod/projects`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch projects");
      }

      setProjects(data.projects || []);
    } catch (error) {
      console.error("Fetch Projects Error:", error);
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    // This starts an async request; project state updates after the response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProjects();
  }, [fetchProjects]);
  useEffect(() => {
    const timer = window.setInterval(fetchProjects, 8000);
    return () => window.clearInterval(timer);
  }, [fetchProjects]);
  useEffect(() => {
    if (!selectedProject) return;
    const latest = projects.find((project) => project.project_id === selectedProject.project_id);
    if (latest) setSelectedProject(latest);
  }, [projects, selectedProject]);
  if (loading) {
    return <div className="hod-projects-page">Loading projects...</div>;
  }

  return (
    <div className="hod-projects-page">
      <div className="hod-projects-intro">
        <div>
          <h2>Projects</h2>
          <p>View and manage all college projects.</p>
        </div>
        <img
          className="hod-projects-astronaut"
          src="/nexus/asset/hod-building-robot.png"
          alt="Astronaut assembling a miniature robot"
        />
      </div>

      <section className="hod-analytics" aria-labelledby="hod-analytics-title">
        <div className="hod-analytics-heading"><div><span></span><h2 id="hod-analytics-title">Project overview</h2><p>Project health, phase progress, and upcoming deadlines.</p></div></div>
        <div className="hod-analytics-grid">
          <article className="hod-analytics-card hod-status-card">
            <h3>Project status</h3><p className="hod-analytics-subtitle">Current portfolio</p>
            <div className="hod-donut" style={donutStyle} role="img" aria-label={`${projectStatusCounts.active} active, ${projectStatusCounts.onHold} on hold, ${projectStatusCounts.completed} completed, ${projectStatusCounts.cancelled} cancelled projects`}><div><strong>{totalProjects}</strong><span>projects</span></div></div>
            <div className="hod-status-legend">{[["Active",projectStatusCounts.active,"active"],["On hold",projectStatusCounts.onHold,"hold"],["Completed",projectStatusCounts.completed,"completed"],["Cancelled",projectStatusCounts.cancelled,"cancelled"]].map(([label,count,key]) => <div key={key}><i className={`legend-dot ${key}`} /><span>{label}</span><strong>{count}</strong></div>)}</div>
          </article>
          <article className="hod-analytics-card hod-phase-card">
            <h3>Phase progress</h3><p className="hod-analytics-subtitle">Progress and next deadline by project</p>
            <div className="hod-phase-head"><span>PROJECT</span><span>PROGRESS</span><span>DEADLINE</span></div>
            {projects.length ? projects.slice(0,5).map((project) => { const phases=project.phases||[]; const completed=phases.filter((phase)=>phase.is_completed||String(phase.status).toUpperCase()==="COMPLETED").length; const percent=phases.length?Math.round(completed/phases.length*100):0; const deadlines=phases.map((phase)=>phase.deadline).filter(Boolean).sort((a,b)=>new Date(a)-new Date(b)); const deadline=deadlines[0]||project.deadline; return <div className="hod-phase-row" key={project.project_id}><div className="hod-phase-project"><strong>{project.project_name}</strong><span>{phases.length?`${phases.length} phases · ${completed} complete`:"No phases added"}</span></div><div className="hod-phase-progress"><div><i style={{width:`${percent}%`}}/></div><b>{phases.length?`${percent}%`:"—"}</b></div><span className="hod-phase-deadline">{deadline?new Date(deadline).toLocaleDateString():"Not set"}</span></div>; }) : <p className="hod-analytics-empty">Projects will appear here when available.</p>}
          </article>
        </div>
      </section>

      {message && <p>{message}</p>}

      {projects.length === 0 ? (
        <div>
          <h3>No Projects Available</h3>
          <p>
            Projects created by Project Leads will appear here.
          </p>
        </div>
      ) : (
        <div>
          {projects.map((project) => (
  <div key={project.project_id} className="hod-project-card">

    <h3>{project.project_name}</h3>

    <p>
      {project.description || "No description available"}
    </p>

    <p>
      <strong>Status:</strong> {project.status}
    </p>

    <p>
      <strong>Current Project Lead:</strong>{" "}
      {project.projectLead
        ? project.projectLead.name
        : "Not Assigned"}
    </p>

    <p>
      <strong> Project Lead Email:</strong>{" "}
      {project.projectLead
        ? project.projectLead.email
        : "Not Assigned"}
    </p>
    <button
  className="view-details-button"
  onClick={() => setSelectedProject(project)}
>
  View Details
</button>

  </div>
))}
        </div>
      )}
      {selectedProject && (
  <div className="project-modal-overlay">
    <div className="project-details-modal">

      <div className="project-modal-header">
        <div>
          <h2>{selectedProject.project_name}</h2>
          <p>Project ID: {selectedProject.project_id}</p>
        </div>

        <button
          className="project-modal-close"
          onClick={() => setSelectedProject(null)}
        >
          ×
        </button>
      </div>

      <div className="project-modal-body">

        <div className="project-detail-item">
          <label>Description</label>
          <p>{selectedProject.description || "Not available"}</p>
        </div>

        <div className="project-detail-item">
          <label>Status</label>
          <p>{selectedProject.status}</p>
        </div>

        <div className="project-detail-item">
          <label>Start Date</label>
          <p>
            {selectedProject.start_date
              ? new Date(selectedProject.start_date).toLocaleDateString()
              : "Not available"}
          </p>
        </div>

        <div className="project-detail-item">
          <label>Deadline</label>
          <p>
            {selectedProject.deadline
              ? new Date(selectedProject.deadline).toLocaleDateString()
              : "Not available"}
          </p>
        </div>

        <div className="project-detail-item">
          <label>Project Lead</label>
          <p>
            {selectedProject.projectLead?.name || "Not Assigned"}
          </p>
        </div>

        <div className="project-detail-item">
          <label>Project Lead Email</label>
          <p>
            {selectedProject.projectLead?.email || "Not Assigned"}
          </p>
        </div>

        <div className="project-detail-item project-detail-item-wide">
          <label className="hod-project-team-heading">Project Team <button type="button" className="hod-team-toggle" aria-expanded={teamOpen} onClick={() => setTeamOpen((open) => !open)}>{teamOpen ? "Hide team" : "Show team"}</button></label>
          {teamOpen && (selectedProject.members || []).length ? (
            <div className="hod-project-team-list">
              {[...(selectedProject.members || [])].sort((a,b) => ({TECH_LEAD:0,TEAM_LEAD:1,TEAM_MEMBER:2}[a.role] ?? 3)-({TECH_LEAD:0,TEAM_LEAD:1,TEAM_MEMBER:2}[b.role] ?? 3)).map((member, index) => (
                <div className="hod-project-team-row" key={member.user_id || member.userId || index}>
                  <strong>{member.name || "Unnamed member"}</strong>
                  <span>{String(member.role || "UNASSIGNED").replaceAll("_", " ")}</span>
                  {member.email && <small>{member.email}</small>}
                </div>
              ))}
            </div>
          ) : teamOpen ? <p>No Tech Lead, Team Lead, or team members assigned.</p> : null}
        </div>

        <div className="project-detail-item project-detail-item-wide">
          <label>Phase Status</label>
          {(selectedProject.phases || []).length ? (
            <div className="hod-project-phase-list">
              {selectedProject.phases.map((phase, index) => (
                <div className="hod-project-phase-row" key={phase.phaseId || phase.phase_id || index}>
                  <strong>{phase.phaseName || phase.phase_name || `Phase ${index + 1}`}</strong>
                  <span>{phase.status || (phase.is_completed ? "COMPLETED" : "NOT STARTED")}</span>
                  {(phase.deadline || phase.objective) && <small>{phase.objective || ""}{phase.objective && phase.deadline ? " · " : ""}{phase.deadline ? `Due ${new Date(phase.deadline).toLocaleDateString()}` : ""}</small>}
                </div>
              ))}
            </div>
          ) : <p>No phases have been created.</p>}
        </div>

      </div>

      <button
        className="project-modal-done"
        onClick={() => setSelectedProject(null)}
      >
        Close Details
      </button>

    </div>
  </div>
)}
    </div>
  );
}

export default HODProjects;
