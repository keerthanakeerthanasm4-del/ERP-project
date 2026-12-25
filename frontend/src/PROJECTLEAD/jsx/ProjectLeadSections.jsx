import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../css/ProjectLeadSections.css";
import { API_URL as API } from "../../api.js";
function useProjects() {
  const [projects, setProjects] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }
    fetch(`${API}/api/project-lead/my-projects`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }).then(async r => {
      const d = await r.json();
      if (!r.ok) throw Error(d.message || "Unable to load projects.");
      setProjects(d.projects || []);
    }).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, []);
  return {
    projects,
    loading,
    error,
    navigate
  };
}
export function ProjectLeadProjects() {
  const { projects, loading, error, navigate } = useProjects();

  return <main className="pl-feature-page pl-projects-page pl-projects-reference">
    <header className="pl-projects-reference-heading">
      <div><span>YOUR WORK</span><h1>Projects</h1><p>Projects you created and manage.</p></div>
      <button className="pl-project-create" onClick={() => navigate("/project-lead/create-project")}><span aria-hidden="true">＋</span> Create Project</button>
    </header>

    {loading ? <div className="pl-projects-message"><span className="pl-loading-mark" aria-hidden="true">◌</span><strong>Loading your projects</strong><p>Getting your workspace ready…</p></div>
      : error ? <div className="pl-projects-message is-error"><strong>We couldn’t load your projects</strong><p>{error}</p></div>
        : projects.length === 0 ? <div className="pl-projects-message"><span className="pl-empty-project-icon" aria-hidden="true">▤</span><strong>No projects yet</strong><p>Create a project to get started.</p><button onClick={() => navigate("/project-lead/create-project")}>＋ Create your first project</button></div>
          : <section className="pl-project-card-grid" aria-label="Projects">{projects.map(project => {
            const status = (project.status || "ACTIVE").toUpperCase();
            const memberCount = (project.members || []).length;
            const deadline = project.deadline
              ? new Date(project.deadline).toLocaleDateString(undefined, { month: "numeric", day: "numeric", year: "numeric" })
              : "Not set";
            return <article className="pl-project-reference-card" key={project.project_id}>
              <div className="pl-project-reference-card-top"><span className="pl-project-reference-icon" aria-hidden="true">▤</span><span className={`pl-project-reference-status is-${status.toLowerCase()}`}>{status.toLowerCase()}</span></div>
              <h2>{project.project_name}</h2>
              <p className="pl-project-reference-id">Project ID: <b>{project.project_id}</b></p>
              <div className="pl-project-reference-detail"><span>Deadline</span><b>{deadline}</b></div>
              <div className="pl-project-reference-detail"><span>Assigned users</span><b>{memberCount}</b></div>
              <button className="pl-project-reference-view" onClick={() => navigate(`/project-lead/projects/${encodeURIComponent(project.project_id)}`)}>View project <span aria-hidden="true">→</span></button>
            </article>;
          })}</section>}
  </main>;
}
export function ProjectLeadTeam() {
  const {
    projects,
    loading,
    error,
    navigate
  } = useProjects();
  const members = new Map();
  projects.forEach(p => (p.members || []).forEach(m => {
    const old = members.get(m.user_id) || {
      ...m,
      projects: []
    };
    old.projects.push(p);
    members.set(m.user_id, old);
  }));
  return <main className="pl-feature-page"><div className="pl-feature-heading"><div><span>PEOPLE</span><h1>Team</h1><p>Users assigned to your projects and their roles.</p></div></div>{loading ? <p className="pl-section-state">Loading team…</p> : error ? <p className="pl-section-state is-error">{error}</p> : members.size === 0 ? <p className="pl-section-state">No users assigned yet. Open a project to add team members.</p> : <section className="pl-section-team-list">{[...members.values()].map(m => <article key={m.user_id} className="pl-section-team-row"><span className="pl-section-avatar">{m.name?.charAt(0)?.toUpperCase() || "U"}</span><div className="pl-section-team-info"><strong>{m.name}</strong><span>{m.usn || "USN not set"} · {m.email}</span><small>Projects: {m.projects.map(p => p.project_name).join(", ")}</small></div><span className="pl-section-role">{m.role?.replaceAll("_", " ")}</span><button onClick={() => navigate(`/project-lead/projects/${encodeURIComponent(m.projects[0].project_id)}`)}>View project</button></article>)}</section>}</main>;
}

export function ProjectLeadMeetings() {
  const { projects, loading, error } = useProjects();
  let user = {};
  try { user = JSON.parse(localStorage.getItem("user") || "{}"); }
  catch { /* use the default storage key */ }
  const storageKey = `project-lead-meetings-${user.user_id || user.email || "default"}`;
  const [meetings, setMeetings] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || "[]"); }
    catch { return []; }
  });
  const [form, setForm] = useState({ title: "", projectId: "", date: "", time: "", location: "", agenda: "" });
  const [saved, setSaved] = useState(false);

  function saveMeetings(next) {
    setMeetings(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const project = projects.find(item => String(item.project_id) === form.projectId);
    const meeting = { ...form, id: crypto.randomUUID(), projectName: project?.project_name || "General meeting" };
    saveMeetings([...meetings, meeting].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`)));
    setForm({ title: "", projectId: "", date: "", time: "", location: "", agenda: "" });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  }

  function removeMeeting(id) {
    saveMeetings(meetings.filter(meeting => meeting.id !== id));
  }

  const now = new Date();
  const upcoming = meetings.filter(meeting => new Date(`${meeting.date}T${meeting.time}`) >= now);
  const past = meetings.filter(meeting => new Date(`${meeting.date}T${meeting.time}`) < now).reverse();
  const orderedUpcoming = [...upcoming].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  const nextMeeting = orderedUpcoming[0];
  const linkedProjectCount = new Set(meetings.filter(meeting => meeting.projectId).map(meeting => meeting.projectId)).size;
  const daysToNextMeeting = nextMeeting
    ? Math.max(0, Math.ceil((new Date(`${nextMeeting.date}T${nextMeeting.time}`) - now) / 86400000))
    : null;

  return <main className="pl-feature-page pl-meetings-page">
    <div className="pl-meetings-hero"><div><span className="pl-meetings-eyebrow">GOOD MORNING, {(user?.name?.split(/\s+/)[0] || "PROJECT LEAD").toUpperCase()}</span><h1>Project meetings</h1><p>Plan conversations, keep your team aligned, and stay ahead of upcoming milestones.</p></div><button className="pl-meetings-create" onClick={() => document.getElementById("schedule-meeting")?.scrollIntoView({ behavior: "smooth" })}>＋ Schedule meeting</button></div>

    <section className="pl-meeting-stats" aria-label="Meeting summary">
      <article className="is-featured"><small>Total meetings</small><strong>{String(meetings.length).padStart(2, "0")}</strong><span>Saved to your calendar</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 19 25 12 44 12 62 6 78 10 98 3" /></svg></article>
      <article><small>Upcoming</small><strong>{String(upcoming.length).padStart(2, "0")}</strong><span>Scheduled ahead</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 18 24 12 43 12 63 7 78 11 98 4" /></svg></article>
      <article><small>Past meetings</small><strong>{String(past.length).padStart(2, "0")}</strong><span>Completed sessions</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 19 25 12 44 12 62 6 78 10 98 3" /></svg></article>
      <article><small>Projects covered</small><strong>{String(linkedProjectCount).padStart(2, "0")}</strong><span>Connected to meetings</span><svg viewBox="0 0 100 24" aria-hidden="true"><path d="M2 18 24 12 43 12 63 7 78 11 98 4" /></svg></article>
    </section>

    <section className="pl-meetings-showcase" id="upcoming-meetings" aria-label="Meeting calendar overview">
      <article className="pl-meetings-portfolio">
        <div className="pl-meetings-panel-heading"><div><span>YOUR CALENDAR</span><h2>Upcoming meetings</h2></div><b>{upcoming.length} upcoming</b></div>
        {orderedUpcoming.length === 0 ? <div className="pl-meetings-list-empty"><span aria-hidden="true">▦</span><strong>No upcoming meetings</strong><p>Schedule a meeting to see it here.</p><button onClick={() => document.getElementById("schedule-meeting")?.scrollIntoView({ behavior: "smooth" })}>＋ Add a meeting</button></div> : <div className="pl-meeting-portfolio-list">{orderedUpcoming.map(meeting => {
          const startsAt = new Date(`${meeting.date}T${meeting.time}`);
          return <article className="pl-meeting-portfolio-row" key={meeting.id}>
            <time className="pl-meeting-date-tile" dateTime={`${meeting.date}T${meeting.time}`}><strong>{startsAt.toLocaleDateString(undefined, { day: "2-digit" })}</strong><span>{startsAt.toLocaleDateString(undefined, { month: "short" })}</span></time>
            <div className="pl-meeting-portfolio-info"><strong>{meeting.title}</strong><small>{meeting.projectName} · {startsAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small>{meeting.location && <span>{/^https?:\/\//i.test(meeting.location) ? <a href={meeting.location} target="_blank" rel="noreferrer">Join meeting ↗</a> : meeting.location}</span>}</div>
            <button type="button" className="pl-meeting-delete" onClick={() => removeMeeting(meeting.id)} aria-label={`Delete ${meeting.title}`}>Delete</button>
          </article>;
        })}</div>}
        {past.length > 0 && <details className="pl-meetings-past"><summary>Past meetings ({past.length})</summary><div className="pl-meeting-portfolio-list">{past.map(meeting => <article className="pl-meeting-portfolio-row is-past" key={meeting.id}><time className="pl-meeting-date-tile"><strong>{new Date(`${meeting.date}T${meeting.time}`).toLocaleDateString(undefined, { day: "2-digit" })}</strong><span>{new Date(`${meeting.date}T${meeting.time}`).toLocaleDateString(undefined, { month: "short" })}</span></time><div className="pl-meeting-portfolio-info"><strong>{meeting.title}</strong><small>{meeting.projectName} · {new Date(`${meeting.date}T${meeting.time}`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small></div><button type="button" className="pl-meeting-delete" onClick={() => removeMeeting(meeting.id)}>Delete</button></article>)}</div></details>}
      </article>

      <article className="pl-meeting-next-panel">
        <div className="pl-meeting-next-top"><span>NEXT MEETING</span>{nextMeeting && <time>{new Date(`${nextMeeting.date}T${nextMeeting.time}`).toLocaleDateString(undefined, { day: "2-digit", month: "short" })}</time>}</div>
        {nextMeeting ? <><h2>{nextMeeting.title}</h2><p>{nextMeeting.projectName}{nextMeeting.location ? ` · ${nextMeeting.location}` : ""}</p><div className="pl-meeting-countdown"><strong>{String(daysToNextMeeting).padStart(2, "0")}</strong><span>days away</span></div><div className="pl-meeting-countdown-track"><span style={{ width: `${Math.max(12, 100 - Math.min(daysToNextMeeting, 30) / 30 * 100)}%` }} /></div><button onClick={() => document.getElementById("upcoming-meetings")?.scrollIntoView({ behavior: "smooth" })}>View calendar <span aria-hidden="true">→</span></button></> : <><h2>Your calendar is open</h2><p>Schedule your next project conversation and it will appear here.</p><div className="pl-meeting-countdown"><strong>—</strong><span>days away</span></div><div className="pl-meeting-countdown-track"><span style={{ width: "0%" }} /></div><button onClick={() => document.getElementById("schedule-meeting")?.scrollIntoView({ behavior: "smooth" })}>Schedule a meeting <span aria-hidden="true">→</span></button></>}
      </article>
    </section>

    <form className="pl-meeting-form pl-meeting-form-wide" id="schedule-meeting" onSubmit={handleSubmit}>
      <div className="pl-meeting-form-heading"><span className="pl-meetings-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg></span><div><h2>Schedule a meeting</h2><p>Add a meeting to your workspace calendar.</p></div></div>
      {saved && <p className="pl-meeting-success" role="status">Meeting scheduled successfully.</p>}
      {error && <p className="pl-section-state is-error">Projects could not be loaded. You can still schedule a general meeting.</p>}
      <div className="pl-meeting-form-fields">
        <label>Meeting title<input required maxLength="100" placeholder="e.g. Project progress review" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label>
        <label>Project<select value={form.projectId} onChange={event => setForm({ ...form, projectId: event.target.value })}><option value="">General meeting</option>{projects.map(project => <option key={project.project_id} value={project.project_id}>{project.project_name}</option>)}</select>{loading && <small>Loading your projects…</small>}</label>
        <div className="pl-meeting-form-row"><label>Date<input type="date" required min={new Date().toISOString().slice(0, 10)} value={form.date} onChange={event => setForm({ ...form, date: event.target.value })} /></label><label>Time<input type="time" required value={form.time} onChange={event => setForm({ ...form, time: event.target.value })} /></label></div>
        <label>Location or meeting link<input maxLength="240" placeholder="Room number or video call URL" value={form.location} onChange={event => setForm({ ...form, location: event.target.value })} /></label>
        <label className="pl-meeting-agenda-field">Agenda / details<textarea rows="4" maxLength="1000" placeholder="Topics to discuss, notes, or preparation…" value={form.agenda} onChange={event => setForm({ ...form, agenda: event.target.value })} /></label>
        <button className="pl-meeting-submit" type="submit">＋ Schedule meeting</button>
      </div>
    </form>
  </main>;
}
