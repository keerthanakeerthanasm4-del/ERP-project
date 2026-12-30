import { API_URL } from "../api.js";

// Same ERP API endpoints and payloads as the original App.jsx. The only
// difference is that values now arrive from the approved Nexus visual forms.
export function createNexusAuth({
  saveLogin,
  navigate,
  setStatus,
  googleClientId = "",
  fetchImpl = globalThis.fetch.bind(globalThis),
  browserWindow = window,
  browserDocument = document,
  apiUrl = API_URL,
}) {
  let disposed = false;
  let loginBusy = false;
  let registerBusy = false;
  let googleClient = null;
  let googleLoading = false;
  let googleRemember = true;
  let cleanupGoogle = () => {};

  const status = (kind, message, busy = false) => {
    if (!disposed) setStatus(kind, message, busy);
  };
  const finishLogin = (data, rememberMe) => {
    if (!disposed) saveLogin(data, rememberMe, navigate);
  };

  async function login({ email, password, rememberMe }) {
    if (disposed || loginBusy) return;
    loginBusy = true;
    status("login", "", true);
    let message = "";
    try {
      const response = await fetchImpl(`${apiUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) {
        message = data.message || "Invalid email or password";
        return;
      }
      finishLogin(data, rememberMe);
    } catch (error) {
      console.error("Login error:", error);
      message = "Unable to connect to the backend.";
    } finally {
      loginBusy = false;
      status("login", message);
    }
  }

  async function register({ name, usn, email, password, confirmPassword }) {
    if (disposed || registerBusy) return;
    status("signup", "");
    if (password !== confirmPassword) {
      status("signup", "Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      status("signup", "Password must contain at least 8 characters.");
      return;
    }
    registerBusy = true;
    status("signup", "", true);
    let message = "";
    try {
      const response = await fetchImpl(`${apiUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          usn: usn.trim().toUpperCase(),
          email: email.trim(),
          password,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        message = data.message || "Registration failed.";
        return;
      }
      finishLogin(data, true);
    } catch (error) {
      console.error("Registration error:", error);
      message = "Unable to connect to the backend. Please try again.";
    } finally {
      registerBusy = false;
      status("signup", message);
    }
  }

  function prepareGoogle() {
    if (disposed || !googleClientId || googleClient || googleLoading) return;
    const initializeGoogle = () => {
      googleLoading = false;
      if (disposed) return;
      if (!browserWindow.google?.accounts?.oauth2) {
        status("login", "Google sign-in could not be initialized. Please refresh the page.");
        return;
      }
      googleClient = browserWindow.google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: "openid email profile",
        callback: async (googleResponse) => {
          if (disposed || loginBusy) return;
          if (googleResponse.error || !googleResponse.access_token) {
            status("login", "Google sign-in was cancelled or could not be completed.");
            return;
          }
          loginBusy = true;
          status("login", "", true);
          let message = "";
          try {
            const response = await fetchImpl(`${apiUrl}/api/auth/google`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ accessToken: googleResponse.access_token }),
            });
            const data = await response.json();
            if (!response.ok) {
              message = data.message || "Google login failed.";
              return;
            }
            finishLogin(data, googleRemember);
          } catch (error) {
            console.error("Google login error:", error);
            message = "Unable to connect to the backend.";
          } finally {
            loginBusy = false;
            status("login", message);
          }
        },
        error_callback: (error) => {
          console.error("Google popup error:", error);
          status("login", "Google account selection was cancelled or blocked.");
        },
      });
    };
    if (browserWindow.google?.accounts?.oauth2) {
      initializeGoogle();
      return;
    }
    let script = browserDocument.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    let createdScript = false;
    if (!script) {
      script = browserDocument.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      createdScript = true;
    }
    const onError = () => {
      googleLoading = false;
      status("login", "Google sign-in could not be loaded. Please refresh the page.");
    };
    googleLoading = true;
    script.addEventListener("load", initializeGoogle);
    script.addEventListener("error", onError);
    cleanupGoogle = () => {
      script.removeEventListener("load", initializeGoogle);
      script.removeEventListener("error", onError);
    };
    if (createdScript) browserDocument.head.appendChild(script);
  }

  // The button invokes this directly in the same user gesture (no async message
  // between frames), allowing the existing Google account chooser to open.
  function google(rememberMe) {
    if (disposed || loginBusy) return;
    status("login", "");
    if (!googleClientId) {
      status("login", "Google sign-in is not configured. Use your email and password instead.");
      return;
    }
    if (!googleClient) {
      prepareGoogle();
      if (!googleClient) {
        status("login", "Google sign-in is loading. Please try again in a moment.");
        return;
      }
    }
    googleRemember = rememberMe;
    googleClient.requestAccessToken({ prompt: "select_account" });
  }

  function forgotPassword() {
    status("login", "Password recovery is not configured yet.");
  }

  return {
    login, register, google, forgotPassword, prepareGoogle,
    dispose() {
      disposed = true;
      cleanupGoogle();
    },
  };
}

export function saveLogin(data, rememberMe, navigate) {
  localStorage.removeItem("token");
  sessionStorage.removeItem("token");
  if (rememberMe) {
    localStorage.setItem("token", data.token);
  } else {
    sessionStorage.setItem("token", data.token);
  }

  localStorage.setItem("user", JSON.stringify(data.user));

  if (data.user?.role === "PROJECT_LEAD") {
    const accountId =
      data.user.id ?? data.user.user_id ?? data.user.email ?? data.user.usn;
    const seenKey = accountId
      ? "projectLeadCoverSeen:" + String(accountId).trim().toLowerCase()
      : null;
    const hasSeenCover = seenKey && localStorage.getItem(seenKey) === "true";

    if (seenKey && !hasSeenCover) {
      localStorage.setItem(seenKey, "true");
      navigate("/project-lead/welcome", {
        replace: true,
        state: { firstLoginCover: true },
      });
      return;
    }
  }

  if (data.user?.role === "PROJECT_LEAD") {
  navigate("/project-lead/dashboard");
} else if (data.user?.role === "TECH_LEAD") {
  navigate("/tech-lead");
} else if (data.user?.role === "TEAM_MEMBER") {
  navigate("/team-member/dashboard");
}else {
  navigate("/dashboard");
}
}
