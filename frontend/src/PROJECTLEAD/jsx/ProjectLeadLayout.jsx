import { NavLink, Navigate, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useState } from "react";
import { Bell, CalendarDays, LogOut, Moon, Sun } from "lucide-react";
import "../css/ProjectLeadLayout.css";
import "../css/ProjectLeadMotion.css";
import "../css/ProjectLeadThemes.css";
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

  let user = null;

  try {
    const storedUser =
      localStorage.getItem("user") ||
      sessionStorage.getItem("user");

    user = storedUser ? JSON.parse(storedUser) : null;
  } catch {
    user = null;
  }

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
  function openDashboardNotifications() {
    if (location.pathname !== "/project-lead/dashboard") {
      navigate("/project-lead/dashboard#upcoming-meetings");
      return;
    }
    document.getElementById("upcoming-meetings")?.scrollIntoView({ behavior: "auto", block: "start" });
  }
  return <main className="pl-app-shell" data-pl-theme={theme}>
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
      <div className="pl-sidebar-bottom"><button className="pl-sidebar-logout" type="button" onClick={logout}><LogOut size={17} />Log out</button></div>
    </aside>
    <section className="pl-main-area">
      <header className="pl-topbar"><div className="pl-breadcrumb"><span>Workspace</span><b>/</b><strong>{location.pathname.split("/").filter(Boolean).slice(-1)[0]?.replaceAll("-", " ") || "Dashboard"}</strong></div><div className="pl-topbar-actions"><button className="pl-notifications-toggle" type="button" onClick={openDashboardNotifications} aria-label="View upcoming meetings" title="Upcoming meetings"><Bell size={17} /></button><button className="pl-theme-toggle" type="button" onClick={changeTheme} aria-label={`Switch to ${theme === "midnight" ? "Ice Silver" : "Midnight"} theme`} title={`Switch to ${theme === "midnight" ? "Ice Silver" : "Midnight"} theme`}>{theme === "midnight" ? <Sun size={16} /> : <Moon size={16} />}<span>{theme === "midnight" ? "Ice Silver" : "Midnight"}</span></button></div></header>
      <Outlet />
    </section>
  </main>;
}
