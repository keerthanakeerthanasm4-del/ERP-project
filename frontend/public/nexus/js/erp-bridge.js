(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const login = $("loginForm");
  const signup = $("signupForm");
  const remember = $("erpRemember");
  const google = $("erpGoogle");
  const forgot = $("erpForgot");
  const usn = $("usn");

  function setStatus(kind, message = "", busy = false) {
    const form = kind === "signup" ? signup : login;
    form.setAttribute("aria-busy", String(busy));
    form.querySelector('button[type="submit"]').disabled = busy;
    if (kind === "login") google.disabled = busy;
    const note = form.querySelector(".form-note");
    note.textContent = message || (busy ? (kind === "login" ? "Signing in…" : "Creating account…") : "");
  }
  function withBridge(kind, action) {
    const bridge = window.nexusERPBridge;
    if (!bridge) {
      setStatus(kind, "The ERP connection is not ready. Please refresh and try again.");
      return;
    }
    action(bridge);
  }
  let lastMode = window.nexusMotion.mode;
  window.addEventListener("nexus:route", (event) => {
    const nextMode = event.detail;
    if (lastMode !== nextMode && ["login", "signup"].includes(lastMode)) {
      const oldForm = lastMode === "login" ? login : signup;
      oldForm.reset();
      oldForm.querySelectorAll("[data-show]").forEach((toggle) => {
        $(toggle.dataset.show).type = "password";
        toggle.textContent = "Show";
      });
      if (lastMode === "signup") window.nexusValidateSignup();
      if (oldForm.getAttribute("aria-busy") !== "true") setStatus(lastMode, "");
    }
    lastMode = nextMode;
  });
  window.nexusEntryUI = {
    setStatus,
    setMode(mode) { window.nexusEntryRoute(mode); },
  };
  login.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!login.reportValidity() || login.getAttribute("aria-busy") === "true") return;
    withBridge("login", (bridge) => bridge.login({
      email: $("email").value,
      password: $("password").value,
      rememberMe: remember.checked,
    }));
  });
  signup.addEventListener("submit", (event) => {
    event.preventDefault();
    window.nexusValidateSignup();
    if (!signup.reportValidity() || signup.getAttribute("aria-busy") === "true") return;
    withBridge("signup", (bridge) => bridge.register({
      name: $("name").value,
      usn: usn.value,
      email: $("newEmail").value,
      password: $("newPass").value,
      confirmPassword: $("confirmPass").value,
    }));
  });
  usn.addEventListener("input", () => { usn.value = usn.value.toUpperCase(); });
  google.addEventListener("click", () => withBridge("login", (bridge) => bridge.google(remember.checked)));
  forgot.addEventListener("click", () => withBridge("login", (bridge) => bridge.forgotPassword()));
})();
