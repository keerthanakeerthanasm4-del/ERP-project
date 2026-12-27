import { NavLink, Navigate, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useState } from "react";
import { CalendarDays, Moon, Sun } from "lucide-react";
import Particles from "./Particles.jsx";
import WorkspaceMotion from "./WorkspaceMotion.jsx";
import "../css/ProjectLeadLayout.css";
import "../css/ProjectLeadMotion.css";
import "../css/ProjectLeadThemes.css";
import "../css/FullCanvasMotion.css";
export default function ProjectLeadLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem("projectLeadTheme");
    return ["midnight", "silver"].includes(saved) ? saved : "midnight";
  });
  function changeTheme() {
    const nextTheme = theme === "midnight" ? "silver" : "midnight";
    setTheme(nextTheme);
    localStorage.setItem("projectLeadTheme", nextTheme);
  }
  const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token");

  const user = (() => {
    try {
      const storedUser =
        localStorage.getItem("user") ||
        sessionStorage.getItem("user");

      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  })();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "PROJECT_LEAD") {
    return <Navigate to="/dashboard" replace />;
  }
  function logout() {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  }
  return <main className="pl-app-shell" data-pl-theme={theme}>
    <WorkspaceMotion />
    <div className="pl-global-particles" aria-hidden="true">
      <Particles
        particleColors={theme === "silver" ? ["#3A0F34", "#EAAA00", "#755000"] : ["#ffffff", "#d9b8ff", "#8b5cf6"]}
        particleCount={200}
        particleSpread={10}
        speed={0.1}
        particleBaseSize={36}
        glow={0.5}
        twinkle={0.3}
        moveParticlesOnHover
        hoverEffect="parallax"
        sizeRandomness={1}
        shape="circle"
        depthOfField={0}
        connections={false}
        particleHoverFactor={1}
        hoverRadius={140}
        drift="none"
        driftSpeed={1}
        alphaParticles={false}
        disableRotation={false}
        cameraDistance={20}
        variation={0}
        opacity={0.78}
        clickBurst
        intro
        lightMode={false}
      />
    </div>
    <aside className="pl-sidebar">
      <div className="pl-brand-lockup"><div className="pl-brand-mark">S</div><div><strong>SVCE</strong><span>Project Portal</span></div></div>
      <div className="pl-sidebar-rule" /><p className="pl-side-label">WORKSPACE</p>
      <nav className="pl-side-nav" aria-label="Main navigation">
        <NavLink to="/project-lead/dashboard" end className={({
          isActive
        }) => `pl-side-link${isActive ? " is-active" : ""}`}><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg><span>Dashboard</span></NavLink>
        <NavLink to="/project-lead/projects" className={({
          isActive
        }) => `pl-side-link${isActive ? " is-active" : ""}`}><svg viewBox="0 0 24 24"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H10l2 2h7.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" /><path d="M3 10h18" /></svg><span>Projects</span></NavLink>
        <NavLink to="/project-lead/meetings" className={({ isActive }) => `pl-side-link${isActive ? " is-active" : ""}`}><CalendarDays size={19} /><span>Meetings</span></NavLink>
        <NavLink to="/project-lead/profile" end className={({
          isActive
        }) => `pl-side-link${isActive ? " is-active" : ""}`}><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg><span>Profile</span></NavLink>
      </nav>
    </aside>
    <section className="pl-main-area">
      <header className="pl-topbar"><div className="pl-breadcrumb"><span>Workspace</span><b>/</b><strong>{location.pathname.split("/").filter(Boolean).slice(-1)[0]?.replaceAll("-", " ") || "Dashboard"}</strong></div><div className="pl-topbar-actions"><button className="pl-theme-toggle" type="button" onClick={changeTheme} aria-label={`Switch to ${theme === "midnight" ? "Ice Silver" : "Midnight"} theme`} title={`Switch to ${theme === "midnight" ? "Ice Silver" : "Midnight"} theme`}>{theme === "midnight" ? <Sun size={16} /> : <Moon size={16} />}<span>{theme === "midnight" ? "Ice Silver" : "Midnight"}</span></button><button className="pl-topbar-logout" type="button" onClick={logout}>Log out</button></div></header>
      <Outlet />
    </section>
  </main>;
}
