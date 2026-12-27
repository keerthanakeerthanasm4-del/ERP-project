import { API_URL } from "../api.js";

// Adjust these paths and response mappings when the backend contract is ready.
const paths = {
  profile: "/api/tech-lead/profile",
  tasks: "/api/tech-lead/task-studio",
};

export function currentToken() {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
}

async function request(path, options = {}) {
  const token = currentToken();
  if (!token) throw new Error("Sign in to load your account data.");
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...options.headers },
  });
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("The data service is unavailable. Please try again later.");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "Unable to complete the request.");
  return result;
}

export const techLeadApi = {
  getProfile: (signal) => request(paths.profile, { signal }),
  saveProfile: (profile) => request(paths.profile, { method: "PUT", body: JSON.stringify(profile) }),
  getTaskStudio: (signal) => request(paths.tasks, { signal }),
  createTask: (task) => request(paths.tasks, { method: "POST", body: JSON.stringify(task) }),
  updateTask: (id, task) => request(`${paths.tasks}/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(task) }),
  deleteTask: (id) => request(`${paths.tasks}/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
