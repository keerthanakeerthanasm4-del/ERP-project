import { useCallback, useEffect, useState } from "react";
import { API_URL } from "../../api.js";

// The local Vite proxy forwards /api to the shared ERP backend.
export const TEAM_LEAD_API_URL = import.meta.env.DEV ? "" : API_URL;

export function getToken() {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
}

export function useTeamLeadProjects() {
  const [state, setState] = useState({ loading: true, data: null, error: "", status: 0 });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt(n => n + 1), []);
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setState({ loading: false, data: null, error: "Please log in to continue.", status: 401 });
      return;
    }
    const controller = new AbortController();
    setState({ loading: true, data: null, error: "", status: 0 });
    let inFlight = false;
    const load = async (background = false) => {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      try {
        const response = await fetch(`${TEAM_LEAD_API_URL}/api/team-lead/my-projects`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          if (!background || response.status === 401) setState({ loading: false, data: null, error: result?.message || "Unable to load projects.", status: response.status });
          return;
        }
        if (!result || !Array.isArray(result.projects) || typeof result.isTeamLead !== "boolean") {
          throw new Error("The Team Lead API returned an unexpected response.");
        }
        setState({ loading: false, data: result, error: "", status: 200 });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (!background) setState({ loading: false, data: null, error: error.message || "Unable to connect to the backend.", status: 0 });
      } finally {
        inFlight = false;
      }
    };
    const refresh = () => { if (!document.hidden) void load(true); };
    void load();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [attempt]);
  return { ...state, retry };
}

export async function saveTeamLeadPhase(project, phaseName, deadline, editingId = null) {
  const response = await fetch(`${TEAM_LEAD_API_URL}/api/team-lead/projects/${encodeURIComponent(project.project_id)}/phases${editingId ? `/${editingId}` : ""}`, {
    method: editingId ? "PUT" : "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify({ phaseName, deadline }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "Unable to create phase.");
  return result;
}

export async function generateTeamLeadSuggestions(input) {
  const response = await fetch(`${TEAM_LEAD_API_URL}/api/team-lead/ai-drafts`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(input),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "Unable to generate suggestions.");
  return result.items;
}

async function teamLeadMutation(path, method, body) {
  const response = await fetch(`${TEAM_LEAD_API_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "The Team Lead request could not be saved.");
  return result;
}

export function assignTeamLeadTasks(projectId, input) {
  return teamLeadMutation(`/api/team-lead/projects/${encodeURIComponent(projectId)}/tasks`, "POST", input);
}

export function saveTeamLeadChecklist(projectId, phaseId, input) {
  return teamLeadMutation(`/api/team-lead/projects/${encodeURIComponent(projectId)}/phases/${encodeURIComponent(phaseId)}/checklist-items`, "POST", input);
}

export function requestTeamLeadMeeting(projectId, input) {
  return teamLeadMutation(`/api/team-lead/projects/${encodeURIComponent(projectId)}/meetings`, "POST", input);
}

export function updateTeamLeadProfile(input) {
  return teamLeadMutation("/api/team-lead/profile", "PUT", input);
}

export function reviewTeamLeadSubmission(projectId, submissionId, decision, feedback = "") {
  const normalizedDecision = String(decision).toLowerCase().startsWith("approved") ? "APPROVED" : "CHANGES_REQUESTED";
  return teamLeadMutation(
    `/api/team-lead/projects/${encodeURIComponent(projectId)}/submissions/${encodeURIComponent(submissionId)}/review`,
    "PATCH",
    { decision: normalizedDecision, feedback },
  );
}
