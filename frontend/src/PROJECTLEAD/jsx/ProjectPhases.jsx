import React, { useCallback, useEffect, useState } from "react";
import { API_URL } from "../../api.js";
import "../css/ProjectPhases.css";

const STATUS_LABELS = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Pending Review",
  CHANGES_REQUESTED: "Changes Requested",
  APPROVED: "Approved",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
};

function getToken() {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
}

function dateText(value) {
  if (!value) return "Not set";
  return new Date(value).toLocaleDateString();
}

async function readApiResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(response.ok
      ? "The backend returned a page instead of phase data. Restart the backend so it loads the phase API routes."
      : `Phase API is unavailable (HTTP ${response.status}). Restart the backend and try again.`);
  }
  return response.json();
}

export default function ProjectPhases({ projectId, projectName = "Project", onPhasesChange }) {
  const [phases, setPhases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState(null);
  const [feedback, setFeedback] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPhases = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/project-lead/projects/${encodeURIComponent(projectId)}/phases`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await readApiResponse(response);
      if (!response.ok) throw new Error(data.message || "Unable to load phases.");
      const nextPhases = Array.isArray(data.phases) ? data.phases : [];
      setPhases(nextPhases);
      onPhasesChange?.(nextPhases);
    } catch (err) {
      setError(err.message || "Unable to connect to the backend.");
    } finally {
      setLoading(false);
    }
  }, [onPhasesChange, projectId]);

  useEffect(() => { loadPhases(); }, [loadPhases]);

  const completedCount = phases.filter(phase => phase.status === "COMPLETED").length;
  const progress = phases.length ? Math.round(completedCount / phases.length * 100) : 0;

  async function submitReview(phase, decision) {
    setReviewingId(phase.phaseId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_URL}/api/project-lead/projects/${encodeURIComponent(projectId)}/phases/${phase.phaseId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ decision, feedback: feedback[phase.phaseId] || "" }),
      });
      const data = await readApiResponse(response);
      if (!response.ok) throw new Error(data.message || "Unable to save phase review.");
      setNotice(data.message || "Review saved.");
      setFeedback(current => ({ ...current, [phase.phaseId]: "" }));
      await loadPhases();
    } catch (err) {
      setError(err.message || "Unable to connect to the backend.");
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <div className="phases-page">
      <div className="phases-header">
        <div>
          <p className="phases-subtitle">PROJECT MANAGEMENT</p>
          <h1>Review Project Phases</h1>
          <p className="phases-project-name">Project: {projectName}</p>
        </div>
      </div>

      {error && <p className="phase-feedback phase-feedback-error" role="alert">{error}</p>}
      {notice && <p className="phase-feedback" role="status">{notice}</p>}

      <div className="phase-progress-card">
        <div className="progress-info">
          <div><h3>Overall Phase Progress</h3><p>{completedCount} of {phases.length} phases completed</p></div>
          <span className="progress-percentage">{progress}%</span>
        </div>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
      </div>

      <div className="phases-section-heading">
        <div><h2>Team Lead phase plan</h2><p>Review submitted phases and leave feedback when changes are needed.</p></div>
        <span>{phases.length} Phases</span>
      </div>

      <div className="phases-list">
        {loading ? <div className="no-phases"><p>Loading phases…</p></div> : phases.length === 0 ? (
          <div className="no-phases"><h3>No phases submitted yet</h3><p>The Team Lead will see phase creation in their Project Phases page.</p></div>
        ) : phases.map((phase, index) => {
          const review = phase.reviews?.[0];
          const alreadyReviewed = review?.phaseVersion === phase.version && review?.decision !== "PENDING";
          const statusLabel = STATUS_LABELS[phase.status] || phase.status;
          return <div className="phase-card" key={phase.phaseId}>
            <div className="phase-number">{String(index + 1).padStart(2, "0")}</div>
            <div className="phase-main">
              <div className="phase-title-row"><h3>{phase.phaseName}</h3><span className={`phase-status ${(phase.status || "draft").toLowerCase().replaceAll("_", "-")}`}>{statusLabel}</span></div>
              <p className="phase-description">Created by {phase.createdBy?.name || "Team Lead"} · Phase {phase.phaseOrder} · Version {phase.version}</p>
              <div className="phase-dates"><span>Deadline: {dateText(phase.deadline)}</span></div>
              {review?.feedback && <p className="phase-review-note"><strong>Your feedback:</strong> {review.feedback}</p>}
              {!alreadyReviewed && phase.status === "PENDING_REVIEW" && <div className="phase-review-controls">
                <label htmlFor={`phase-feedback-${phase.phaseId}`}>Feedback (optional)</label>
                <textarea id={`phase-feedback-${phase.phaseId}`} rows="2" value={feedback[phase.phaseId] || ""} onChange={event => setFeedback(current => ({ ...current, [phase.phaseId]: event.target.value }))} placeholder="Add a note for the Team Lead" />
                <div className="phase-actions">
                  <button onClick={() => submitReview(phase, "APPROVED")} disabled={reviewingId === phase.phaseId}>{reviewingId === phase.phaseId ? "Saving…" : "Approve phase"}</button>
                  <button className="delete-phase-btn" onClick={() => submitReview(phase, "CHANGES_REQUESTED")} disabled={reviewingId === phase.phaseId}>{reviewingId === phase.phaseId ? "Saving…" : "Request changes"}</button>
                </div>
              </div>}
              {alreadyReviewed && <p className="phase-review-note">You reviewed version {review.phaseVersion}: {STATUS_LABELS[review.decision] || review.decision}.</p>}
            </div>
          </div>;
        })}
      </div>
    </div>
  );
}
