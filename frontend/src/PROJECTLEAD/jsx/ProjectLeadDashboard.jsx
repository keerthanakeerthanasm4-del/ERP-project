import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Clock3,
  FolderKanban,
  BellRing,
} from "lucide-react";
import "../css/ProjectLeadDashboard.css";
import { API_URL } from "../../api.js";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function initials(name = "") {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "PL";
}

function phaseProgress(project) {
  if (String(project.status).toUpperCase() === "COMPLETED") return 100;
  const phases = project.phases || [];
  if (!phases.length) return 0;
  return Math.round((phases.filter((phase) => String(phase.status).toUpperCase() === "COMPLETED").length / phases.length) * 100);
}

function statusLabel(status = "ACTIVE") {
  return String(status).replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value) {
  if (!value) return "No deadline";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "No deadline" : dateFormatter.format(date);
}

function ProjectAvatars({ members = [] }) {
  const visible = members.slice(0, 3);
  const extra = Math.max(0, members.length - visible.length);
  if (!members.length) return <span className="pl-home-no-team">Team not assigned</span>;
  return (
    <span className="pl-home-avatars" aria-label={`${members.length} project team members`}>
      {visible.map((member) => (
        <span className="pl-home-avatar" key={member.user_id || member.membershipId} title={`${member.name} · ${statusLabel(member.role)}`}>
          {member.profileImage ? <img src={member.profileImage} alt="" /> : initials(member.name)}
        </span>
      ))}
      {extra > 0 && <span className="pl-home-avatar pl-home-avatar-extra">+{extra}</span>}
    </span>
  );
}

function ProjectCard({ project, onOpen }) {
  const progress = phaseProgress(project);
  const status = String(project.status || "ACTIVE").toUpperCase();
  return (
    <button className="pl-home-project-card" onClick={() => onOpen(project)}>
      <span className="pl-home-project-top">
        <span className={`pl-home-project-symbol ${status === "COMPLETED" ? "is-complete" : ""}`}><FolderKanban size={19} /></span>
        <span className={`pl-home-status ${status.toLowerCase().replaceAll("_", "-")}`}>{statusLabel(status)}</span>
        <ArrowUpRight className="pl-home-project-open" size={17} aria-hidden="true" />
      </span>
      <span className="pl-home-project-name">{project.project_name || "Untitled project"}</span>
      <span className="pl-home-project-phase">{project.phases?.length ? `${project.phases.length} ${project.phases.length === 1 ? "phase" : "phases"}` : "Phase plan not started"}</span>
      <span className="pl-home-progress-line"><span style={{ width: `${progress}%` }} /></span>
      <span className="pl-home-project-meta"><span>{progress}% complete</span><span>Deadline: {formatDate(project.deadline)}</span></span>
      <span className="pl-home-card-foot"><ProjectAvatars members={project.members || []} /><span className="pl-home-open-label">Open project <ArrowRight size={14} /></span></span>
    </button>
  );
}

export default function ProjectLeadDashboard() {
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [meetingsLoading, setMeetingsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem("user") || sessionStorage.getItem("user");
      setUser(storedUser ? JSON.parse(storedUser) : null);
    } catch {
      setUser(null);
    }

    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    async function loadProjects() {
      try {
        const response = await fetch(`${API_URL}/api/project-lead/my-projects`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load dashboard.");
        setProjects(Array.isArray(data.projects) ? data.projects : []);
      } catch (requestError) {
        setError(requestError.message || "Unable to connect to the backend.");
      } finally {
        setLoading(false);
      }
    }
    loadProjects();
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) return;
    fetch(`${API_URL}/api/project-lead/meetings`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load upcoming meetings.");
        setMeetings(Array.isArray(data.meetings) ? data.meetings : []);
      })
      .catch(error => console.error("Load PL meetings:", error))
      .finally(() => setMeetingsLoading(false));
  }, []);

  const stats = useMemo(() => ({
    active: projects.filter((project) => String(project.status).toUpperCase() === "ACTIVE").length,
    completed: projects.filter((project) => String(project.status).toUpperCase() === "COMPLETED").length,
    onHold: projects.filter((project) => String(project.status).toUpperCase() === "ON_HOLD").length,
  }), [projects]);

  const recentProjects = useMemo(() => [...projects]
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .slice(0, 3), [projects]);

  const greetingHour = new Date().getHours();
  const greeting = greetingHour < 12 ? "Good morning" : greetingHour < 18 ? "Good afternoon" : "Good evening";
  const firstName = user?.name?.trim().split(/\s+/)[0];
  const handleOpenProject = (project) => navigate(`/project-lead/projects/${encodeURIComponent(project.project_id)}`);
  const upcomingMeetings = useMemo(() => meetings
    .filter(meeting => new Date(meeting.startAt).getTime() > Date.now() && String(meeting.status).toUpperCase() !== "CANCELLED")
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
    .slice(0, 3), [meetings]);
  function meetingWhen(meeting) {
    const startAt = new Date(meeting.startAt);
    return Number.isNaN(startAt.getTime()) ? "Time not available" : startAt.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
  }
  return (
    <div className="pl-dashboard-content pl-home-dashboard">
      <section className="pl-home-notification-bar" id="upcoming-meetings" aria-label="Upcoming meetings">
        <div className="pl-home-notification-heading"><span className="pl-home-notification-icon"><BellRing size={19} /></span><div><span className="pl-home-eyebrow">YOUR SCHEDULE</span><h1>Upcoming meetings</h1><p>{greeting}{firstName ? `, ${firstName}` : ", Project Lead"}. Your next department meetings.</p></div></div>
        <div className="pl-home-notification-items">{meetingsLoading ? <span className="pl-home-notification-empty">Loading meetings…</span> : upcomingMeetings.length ? upcomingMeetings.map(meeting => <button type="button" key={meeting.meeting_id} className="pl-home-notification-item" onClick={() => navigate("/project-lead/meetings")}><span className="pl-home-notification-dot" /><span><strong>{meeting.title}</strong><small>{meetingWhen(meeting)} · {meeting.status}</small></span><ArrowUpRight size={14} /></button>) : <span className="pl-home-notification-empty">No upcoming meetings scheduled.</span>}</div>
      </section>

      {loading ? <div className="pl-home-state">Loading your project overview…</div> : error ? (
        <div className="pl-home-state is-error" role="alert">{error}<button onClick={() => window.location.reload()}>Try again</button></div>
      ) : (
        <>
          <section className="pl-home-stats" aria-label="Project summary">
            <article className="pl-home-stat-card stat-gold"><span className="pl-home-stat-icon"><FolderKanban size={19} /></span><div><span>Total projects</span><strong>{projects.length}</strong><small>Your department portfolio</small></div></article>
            <article className="pl-home-stat-card stat-plum"><span className="pl-home-stat-icon"><Clock3 size={19} /></span><div><span>In progress</span><strong>{stats.active}</strong><small>Currently moving forward</small></div></article>
            <article className="pl-home-stat-card stat-gold"><span className="pl-home-stat-icon"><CircleCheck size={19} /></span><div><span>Completed</span><strong>{stats.completed}</strong><small>Successfully delivered</small></div></article>
            <article className="pl-home-stat-card stat-plum"><span className="pl-home-stat-icon"><span className="pl-home-pause-mark">Ⅱ</span></span><div><span>On hold</span><strong>{stats.onHold}</strong><small>Waiting to resume</small></div></article>
          </section>

          <section className="pl-home-main-grid">
            <div className="pl-home-recent-panel">
              <div className="pl-home-section-heading"><div><span className="pl-home-kicker">YOUR WORKSPACE</span><h2>Recent projects</h2><p>Pick up where you left off.</p></div><button className="pl-home-text-link" onClick={() => navigate("/project-lead/projects")}>View all <ArrowRight size={15} /></button></div>
              {recentProjects.length ? <div className="pl-home-project-grid">{recentProjects.map((project) => <ProjectCard key={project.project_id} project={project} onOpen={handleOpenProject} />)}</div> : (
                <div className="pl-home-empty"><span className="pl-home-empty-icon"><FolderKanban size={21} /></span><div><strong>No projects assigned</strong><span>Projects assigned to your Project Lead account will appear here.</span></div></div>
              )}
            </div>
          </section>

          <footer className="pl-home-footer"><span><span className="pl-home-footer-dot" /> Your workspace is up to date</span><span>Build · Plan · Achieve</span><button onClick={() => navigate("/project-lead/projects")}>Browse projects <ArrowRight size={14} /></button></footer>
        </>
      )}
    </div>
  );
}
