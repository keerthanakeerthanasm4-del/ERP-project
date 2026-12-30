import { useMemo, useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import {
  CalendarDays,
  ChevronDown,
  Folder,
  Search,
  Users,
  FileText,
} from "lucide-react";

import projectArtwork from "../assets/png/project-hero-midnight.png";
import "./ProjectWorkspace.css";
import "./Home.css";
import { techLeadApi } from "./techLeadApi.js";

function projectName(project) {
  return (
    project.project_name ||
    project.projectName ||
    project.name ||
    "Untitled project"
  );
}

function projectId(project) {
  return (
    project.project_id ??
    project.projectId ??
    project.id ??
    null
  );
}

function dateLabel(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function formatFileSize(value) {
  const size = Number(value);

  if (!Number.isFinite(size) || size < 0) return "";

  if (size < 1024) return `${size} bytes`;

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function ProjectArt() {
  return (
    <img
      className="pw-art"
      src={projectArtwork}
      alt=""
      aria-hidden="true"
    />
  );
}

export default function ProjectWorkspace({
  projects = [],
  loading = false,
  error = "",
}) {
  const location = useLocation();

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionsError, setSubmissionsError] = useState("");

  // Prevent an older request from replacing a newer selection.
  const requestIdRef = useRef(0);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return projects.filter((project) =>
      projectName(project).toLowerCase().includes(query)
    );
  }, [projects, search]);

  useEffect(() => {
    const selectedProjectId = location.state?.selectedProjectId;

    if (!selectedProjectId || !projects.length) return;

    const matchingProject = projects.find(
      (project) =>
        String(projectId(project)) === String(selectedProjectId)
    );

    if (matchingProject) {
      setSelected(projectId(matchingProject));
    }
  }, [location.state, projects]);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
    };
  }, []);

  function clearSubmissionSelection() {
    requestIdRef.current += 1;
    setSelectedPerson(null);
    setSubmissions([]);
    setSubmissionsError("");
    setSubmissionsLoading(false);
  }

  async function handleTeamLeadClick(project, teamLead) {
    const currentProjectId = projectId(project);
    const userId = teamLead.user_id ?? teamLead.userId;

    requestIdRef.current += 1;
    const requestId = requestIdRef.current;

    setSelectedPerson({
      projectId: currentProjectId,
      userId,
      name: teamLead.name || "Team Lead",
    });

    setSubmissions([]);
    setSubmissionsError("");

    if (!currentProjectId || !userId) {
      setSubmissionsLoading(false);
      setSubmissionsError(
        "Project ID or Team Lead user ID is missing."
      );
      return;
    }

    setSubmissionsLoading(true);

    try {
      const data = await techLeadApi.getSubmissions(
        currentProjectId,
        userId
      );

      if (requestId !== requestIdRef.current) return;

      setSubmissions(
        Array.isArray(data.submissions)
          ? data.submissions
          : []
      );
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      setSubmissionsError(
        err.message || "Unable to load Team Lead submissions."
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setSubmissionsLoading(false);
      }
    }
  }

  return (
    <section
      className="pw-page tl-dashboard"
      data-theme={
        localStorage.getItem("nexus-tech-lead-theme") || "midnight"
      }
    >
      <header className="pw-heading">
        <h1>My Projects</h1>
        <p>
          View your assigned projects, team details and Team Lead
          submissions.
        </p>
      </header>

      <div className="pw-hero">
        <div className="pw-hero-copy">
          <span className="pw-eyebrow">NEXUS ERP</span>

          <h2>
            Project <em>Workspace</em>
          </h2>

          <span className="pw-underline" />

          <label className="pw-search">
            <Search size={19} />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search project..."
              aria-label="Search projects"
            />
          </label>
        </div>

        <ProjectArt />
      </div>

      {loading ? (
        <p className="pw-empty" role="status">
          Loading projects...
        </p>
      ) : error ? (
        <div className="pw-empty" role="alert">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </div>
      ) : !filtered.length ? (
        <p className="pw-empty">
          {search
            ? "No projects match your search."
            : "Your assigned projects will appear here."}
        </p>
      ) : (
        <div className="pw-list">
          {filtered.map((project) => {
            const id = projectId(project) ?? projectName(project);
            const open = selected === id;

            const allMembers = Array.isArray(project.members)
              ? project.members
              : [];

            const teamLeads = allMembers.filter(
              (member) =>
                String(member.role || "").toUpperCase() === "TEAM_LEAD"
            );

            const teamMembers = allMembers.filter(
              (member) =>
                String(member.role || "").toUpperCase() === "TEAM_MEMBER"
            );

            const phases = Array.isArray(project.phases)
              ? project.phases
              : [];

            const isSelectedProject =
              selectedPerson?.projectId === projectId(project);

            return (
              <article className="pw-project" key={id}>
                <button
                  type="button"
                  className="pw-project-trigger"
                  aria-expanded={open}
                  onClick={() => {
                    setSelected(open ? null : id);
                    clearSubmissionSelection();
                  }}
                >
                  <span className="pw-folder">
                    <Folder size={25} />
                  </span>

                  <strong>{projectName(project)}</strong>

                  <ChevronDown
                    className={
                      open ? "pw-chevron open" : "pw-chevron"
                    }
                    size={20}
                  />
                </button>

                {open && (
                  <div className="pw-details">
                    <p>
                      <CalendarDays size={16} />
                      Deadline · {dateLabel(project.deadline)}
                    </p>

                    <h3>
                      <Users size={17} />
                      Team Lead
                    </h3>

                    {teamLeads.length ? (
                      <ul>
                        {teamLeads.map((member, index) => (
                          <li
                            key={
                              member.user_id ??
                              member.userId ??
                              `team-lead-${index}`
                            }
                          >
                            <button
                              type="button"
                              onClick={() =>
                                handleTeamLeadClick(project, member)
                              }
                            >
                              {member.name || "Team Lead"}
                            </button>
                            {" · Team Lead"}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No Team Lead assigned to this project.</p>
                    )}

                    <h3>
                      <Users size={17} />
                      Team Members
                    </h3>

                    {teamMembers.length ? (
                      <ul>
                        {teamMembers.map((member, index) => (
                          <li
                            key={
                              member.user_id ??
                              member.userId ??
                              `team-member-${index}`
                            }
                          >
                            {member.name || "Member"}
                            {" · Team Member"}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No Team Members assigned.</p>
                    )}

                    {isSelectedProject && (
                      <div className="pw-submissions">
                        <h3>
                          Final Submissions · {selectedPerson.name}
                        </h3>

                        {submissionsLoading ? (
                          <p role="status">
                            Loading Team Lead submissions...
                          </p>
                        ) : submissionsError ? (
                          <p role="alert">{submissionsError}</p>
                        ) : submissions.length ? (
                          <ul>
                            {submissions.map((submission) => {
                              const files = Array.isArray(
                                submission.files
                              )
                                ? submission.files
                                : [];

                              return (
                                <li key={submission.submissionId}>
                                  <strong>
                                    {submission.individualTask?.title ||
                                      "Submitted work"}
                                  </strong>

                                  <p>
                                    {submission.description ||
                                      "No description provided."}
                                  </p>

                                  <p>
                                    Status:{" "}
                                    {String(
                                      submission.status || "SUBMITTED"
                                    ).replaceAll("_", " ")}
                                  </p>

                                  <p>
                                    Submitted:{" "}
                                    {dateLabel(submission.submittedAt)}
                                  </p>

                                  <div className="pw-submission-files">
                                    <h5>
                                      <FileText
                                        size={14}
                                        style={{
                                          verticalAlign: "middle",
                                          marginRight: "5px",
                                        }}
                                      />
                                      Attached Files ({files.length})
                                    </h5>

                                    {files.length ? (
                                      <div className="pw-submission-file-list">
                                        {files.map((file) => (
                                          <div
                                            className="pw-submission-file"
                                            key={file.fileId}
                                          >
                                            <div className="pw-submission-file-info">
                                              <span className="pw-submission-file-name">
                                                {file.fileName ||
                                                  "Unnamed file"}
                                              </span>

                                              <span className="pw-submission-file-meta">
                                                {file.fileType || "File"}
                                                {formatFileSize(
                                                  file.fileSize
                                                )
                                                  ? ` · ${formatFileSize(
                                                      file.fileSize
                                                    )}`
                                                  : ""}
                                              </span>
                                            </div>

                                            {file.fileUrl ? (
                                              <div className="pw-submission-file-actions">
                                                <a
                                                  href={file.fileUrl}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="pw-file-open"
                                                >
                                                  Open
                                                </a>

                                                <a
                                                  href={file.fileUrl}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  download={
                                                    file.fileName || true
                                                  }
                                                  className="pw-file-download"
                                                >
                                                  Download
                                                </a>
                                              </div>
                                            ) : (
                                              <span className="pw-file-unavailable">
                                                File link unavailable
                                              </span>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <p>No files attached to this submission.</p>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p>
                            This Team Lead has not submitted any final
                            work for this project yet.
                          </p>
                        )}
                      </div>
                    )}

                    <h3>Project Work</h3>

                    {phases.length ? (
                      <ul>
                        {phases.map((phase, index) => (
                          <li
                            key={
                              phase.phase_id ??
                              phase.phaseId ??
                              `phase-${index}`
                            }
                          >
                            {phase.phase_name ||
                              phase.phaseName ||
                              phase.name ||
                              "Phase"}
                            {" · "}
                            {String(
                              phase.status || "Pending"
                            ).replaceAll("_", " ")}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No phases listed.</p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}