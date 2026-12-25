import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../css/ProjectLeadDashboard.css";
import { API_URL } from "../../api.js";

export default function ProjectLeadDashboard() {
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    try {
      setUser(JSON.parse(localStorage.getItem("user") || "null"));
    } catch {
      setUser(null);
    }

    const token =
      localStorage.getItem("token") || sessionStorage.getItem("token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    async function loadProjects() {
      try {
        const response = await fetch(
          `${API_URL}/api/project-lead/my-projects`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load dashboard.");
        }

        setProjects(data.projects || []);
      } catch (requestError) {
        setError(
          requestError.message || "Unable to connect to the backend."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProjects();
  }, [navigate]);

  const activeProjects = projects.filter(
    (project) => String(project.status).toLowerCase() === "active"
  ).length;
  const completedProjects = projects.filter(
    (project) => String(project.status).toLowerCase() === "completed"
  ).length;
  const assignedProjects = projects.length;
  const allPhases = projects.flatMap(project => project.phases || []);
  const completedPhases = allPhases.filter(phase => phase.is_completed).length;
  const pendingPhases = allPhases.filter(phase => !phase.is_completed).length;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadlineCandidates = projects
    .filter(project => String(project.status || "ACTIVE").toLowerCase() !== "completed")
    .flatMap(project => [
      ...(project.deadline ? [{ project, phase: null, date: new Date(project.deadline) }] : []),
      ...(project.phases || [])
        .filter(phase => !phase.is_completed && phase.deadline)
        .map(phase => ({ project, phase, date: new Date(phase.deadline) })),
    ])
    .filter(item => !Number.isNaN(item.date.getTime()) && item.date >= today)
    .sort((a, b) => a.date - b.date);
  const nextDeadline = deadlineCandidates[0] || null;
  const daysUntilDeadline = nextDeadline
    ? Math.ceil((new Date(nextDeadline.date.getFullYear(), nextDeadline.date.getMonth(), nextDeadline.date.getDate()) - today) / 86400000)
    : null;
  const progressProjects = projects
    .map(project => {
      const phases = Array.isArray(project.phases) ? project.phases : [];
      const completedPhaseCount = phases.filter(phase => phase.is_completed).length;
      return {
        ...project,
        phases,
        completedPhaseCount,
        progress: phases.length ? Math.round(completedPhaseCount / phases.length * 100) : 0,
      };
    })
    .slice(0, 5);

  return (
    <div className="pl-dashboard-content pl-reference-dashboard">
      <section className="pl-reference-heading">
        <div><span>GOOD MORNING, {(user?.name?.split(/\s+/)[0] || "PROJECT LEAD").toUpperCase()}</span><h1>Project Lead dashboard</h1></div>
        <button className="pl-reference-create" onClick={() => navigate("/project-lead/create-project")}>＋ Create project</button>
      </section>

      {loading ? <div className="pl-reference-state">Loading your project workspace…</div>
        : error ? <div className="pl-reference-state is-error">{error}</div>
          : <>
            <section className="pl-reference-stats" aria-label="Project summary">
              <article className="pl-reference-stat is-highlighted"><small>Assigned projects</small><strong>{String(assignedProjects).padStart(2, "0")}</strong><span>Projects in your workspace</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 19 25 12 44 12 62 6 78 10 98 3" /></svg></article>
              <article className="pl-reference-stat"><small>Active projects</small><strong>{String(activeProjects).padStart(2, "0")}</strong><span>Currently underway</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 18 24 12 43 12 63 7 78 11 98 4" /></svg></article>
              <article className="pl-reference-stat"><small>Completed projects</small><strong>{String(completedProjects).padStart(2, "0")}</strong><span>Successfully delivered</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 19 25 12 44 12 62 6 78 10 98 3" /></svg></article>
              <article className="pl-reference-stat"><small>Pending phases</small><strong>{String(pendingPhases).padStart(2, "0")}</strong><span>Work left across projects</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 18 24 12 43 12 63 7 78 11 98 4" /></svg></article>
            </section>

            <section className="pl-reference-showcase">
              <article className="pl-reference-portfolio">
                <div className="pl-reference-panel-heading"><div><span>PORTFOLIO</span><h2>Project progress</h2></div><button onClick={() => navigate("/project-lead/projects")}>View all <span aria-hidden="true">→</span></button></div>
                {progressProjects.length ? <div className="pl-reference-project-list">{progressProjects.map(project => {
                  const phaseDeadlines = project.phases.filter(phase => !phase.is_completed && phase.deadline).map(phase => new Date(phase.deadline)).filter(date => !Number.isNaN(date.getTime()) && date >= today).sort((a, b) => a - b);
                  const projectDeadline = project.deadline ? new Date(project.deadline) : null;
                  const dueDate = phaseDeadlines[0] || (projectDeadline && projectDeadline >= today ? projectDeadline : null);
                  const dueText = dueDate ? `Due ${dueDate.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })}` : "No upcoming deadline";
                  const phaseSummary = project.phases.length
                    ? `${project.completedPhaseCount} of ${project.phases.length} phases completed · ${dueText}`
                    : `0 phases completed · Add phases to track progress · ${dueText}`;
                  return <button className="pl-reference-project-row" key={project.project_id} onClick={() => navigate(`/project-lead/projects/${encodeURIComponent(project.project_id)}`)}>
                    <span className="pl-reference-ring" style={{ "--project-progress": `${project.progress}%` }}><span>{project.progress}%<small>COMPLETE</small></span></span>
                    <span className="pl-reference-project-info"><strong>{project.project_name}</strong><small>{phaseSummary}</small><span className="pl-reference-progress-track"><span style={{ width: `${project.progress}%` }} /></span></span>
                    <span className="pl-reference-chevron" aria-hidden="true">›</span>
                  </button>;
                })}</div> : <div className="pl-reference-empty"><span aria-hidden="true">◔</span><strong>No projects yet</strong><p>Create a project to see its progress here.</p><button onClick={() => navigate("/project-lead/projects")}>Manage projects</button></div>}
              </article>

              <article className="pl-reference-deadline">
                {nextDeadline ? <>
                  <div className="pl-reference-deadline-top"><span>NEXT DEADLINE</span><time>{nextDeadline.date.toLocaleDateString(undefined, { day: "2-digit", month: "short" })}</time></div>
                  <h2>{nextDeadline.phase?.phase_name || "Project deadline"}</h2>
                  <p>{nextDeadline.project.project_name} · {nextDeadline.phase ? "Phase deadline" : "Project deadline"}</p>
                  <div className="pl-reference-days"><strong>{String(daysUntilDeadline).padStart(2, "0")}</strong><span>{daysUntilDeadline === 0 ? "days left · due today" : daysUntilDeadline === 1 ? "day left" : "days left"}</span></div>
                  <div className="pl-reference-deadline-track"><span style={{ width: `${Math.max(8, nextDeadline.project.phases?.length ? Math.round(nextDeadline.project.phases.filter(phase => phase.is_completed).length / nextDeadline.project.phases.length * 100) : 8)}%` }} /></div>
                  <button onClick={() => navigate(`/project-lead/projects/${encodeURIComponent(nextDeadline.project.project_id)}`)}>View timeline <span aria-hidden="true">→</span></button>
                </> : <>
                  <div className="pl-reference-deadline-top"><span>NEXT DEADLINE</span></div><h2>No upcoming deadline</h2><p>Add a due date to a project or an unfinished phase.</p><div className="pl-reference-days"><strong>—</strong><span>days left</span></div><div className="pl-reference-deadline-track"><span style={{ width: "0%" }} /></div><button onClick={() => navigate("/project-lead/projects")}>View projects <span aria-hidden="true">→</span></button>
                </>}
              </article>
            </section>
          </>}
    </div>
  );
}



