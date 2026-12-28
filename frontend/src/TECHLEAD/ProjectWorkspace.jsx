import { useMemo, useState } from "react";
import { CalendarDays, ChevronDown, Folder, Search, Users } from "lucide-react";
import projectArtwork from "../assets/png/project-hero-midnight.png";
import "./ProjectWorkspace.css";

function ProjectArt() {
  return <img className="pw-art" src={projectArtwork} alt="" aria-hidden="true" />;
}

function projectName(project) {
  return project.project_name || project.projectName || project.name || "Untitled project";
}
function projectId(project) {
  return project.project_id ?? project.projectId ?? project.id ?? projectName(project);
}
function dateLabel(value) {
  const date = value && new Date(value);
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

export default function ProjectWorkspace({ projects, loading, error }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const filtered = useMemo(() => projects.filter((project) => projectName(project).toLowerCase().includes(search.trim().toLowerCase())), [projects, search]);
  return <section className="pw-page">
    <header className="pw-heading"><h1>My Projects</h1><p>Select a project to view team leads, members and their work.</p></header>
    <div className="pw-hero">
      <div className="pw-hero-copy">
        <span className="pw-eyebrow">NEXUS ERP</span><h2>Project <em>Workspace</em></h2><span className="pw-underline" />
        <label className="pw-search"><Search size={19} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search project…" aria-label="Search projects" /></label>
      </div>
      <ProjectArt />
    </div>
    {loading ? <p className="pw-empty">Loading projects…</p> : error ? <div className="pw-empty" role="status">
      {error} <button onClick={() => window.location.reload()}>Try again</button>
    </div> : !filtered.length ? <p className="pw-empty">{search ? "No projects match your search." : "Your assigned projects will appear here."}</p> :
      <div className="pw-list">{filtered.map((project) => {
        const id = projectId(project);
        const open = selected === id;
        const members = Array.isArray(project.members) ? project.members : [];
        const phases = Array.isArray(project.phases) ? project.phases : [];
        return <article className="pw-project" key={id}>
          <button className="pw-project-trigger" aria-expanded={open} onClick={() => setSelected(open ? null : id)}>
            <span className="pw-folder"><Folder size={25} /></span><strong>{projectName(project)}</strong>
            <ChevronDown className={open ? "pw-chevron open" : "pw-chevron"} size={20} />
          </button>
          {open && <div className="pw-details">
            <p><CalendarDays size={16} /> Deadline · {dateLabel(project.deadline)}</p>
            <h3><Users size={17} /> Team and members</h3>
            {members.length ? <ul>{members.map((member, index) => <li key={member.userId ?? member.user?.user_id ?? index}>
              {member.user?.name || member.name || "Member"} · {String(member.role || "Member").replaceAll("_", " ")}
            </li>)}</ul> : <p>No team members listed.</p>}
            <h3>Project work</h3>
            {phases.length ? <ul>{phases.map((phase, index) => <li key={phase.phase_id ?? phase.phaseId ?? index}>
              {phase.phase_name || phase.phaseName || phase.name || "Phase"} · {String(phase.status || "Pending").replaceAll("_", " ")}
            </li>)}</ul> : <p>No phases listed.</p>}
          </div>}
        </article>;
      })}</div>}
  </section>;
}
