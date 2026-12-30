
import { API_URL } from "../api.js";

const paths = {
  profile: "/api/tech-lead/profile",
  tasks: "/api/tech-lead/task-studio",
  submissions: "/api/tech-lead/submissions",
};

// Read the same token keys used by your existing login.
export function currentToken() {
  try {
    return (
      localStorage.getItem("token") ||
      sessionStorage.getItem("token") ||
      ""
    );
  } catch (error) {
    console.error("Unable to access login token:", error);
    return "";
  }
}

async function request(path, options = {}) {
  const token = currentToken();

  if (!token) {
    throw new Error(
      "Login token not found. Please sign in again."
    );
  }

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;

    throw new Error(
      "Cannot connect to the server. Check whether the backend is running."
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error(
      "The server returned an invalid response."
    );
  }

  if (!response.ok) {
    throw new Error(
      result.message ||
      `Request failed (${response.status}).`
    );
  }

  return result;
}

export const techLeadApi = {
  getProfile: (signal) =>
    request(paths.profile, { signal }),

  saveProfile: (profile) =>
    request(paths.profile, {
      method: "PUT",
      body: JSON.stringify(profile),
    }),

  getTaskStudio: (signal) =>
    request(paths.tasks, { signal }),

  createTask: (task) =>
    request(paths.tasks, {
      method: "POST",
      body: JSON.stringify(task),
    }),

  updateTask: (id, task) =>
    request(
      `${paths.tasks}/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        body: JSON.stringify(task),
      }
    ),

  deleteTask: (id) =>
    request(
      `${paths.tasks}/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    ),

  getSubmissions: (projectId, userId, signal) => {
    const query = new URLSearchParams({
      projectId: String(projectId),
      userId: String(userId),
    });

    return request(
      `${paths.submissions}?${query.toString()}`,
      { signal }
    );
  },
};
