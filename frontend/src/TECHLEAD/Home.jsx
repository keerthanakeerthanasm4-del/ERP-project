import { useEffect , useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  FolderKanban,
  House,
  Menu,
  Moon,
  Sun,
  UserCog,
  UserRound,
  Users,
} from "lucide-react";

import { API_URL } from "../api.js";
import TechLeadProfile from "./TechLeadProfile.jsx";
import TaskStudio from "./TaskStudio.jsx";
import ProjectWorkspace from "./ProjectWorkspace.jsx";
import "./Home.css";
import techLeadHomeBanner from "../assets/png/tech-lead-home-banner.png";

const THEME_KEY = "nexus-tech-lead-theme";
const iconAnimations = new WeakMap();

function animateClickedIcon(event) {
  const control = event.target.closest?.("button, a");
  const icon = event.target.closest?.("svg") || control?.querySelector("svg");
  if (!icon?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  iconAnimations.get(icon)?.cancel();
  const animation = icon.animate([
    { transform: "translateY(0) scale(1)" },
    { transform: "translateY(-4px) scale(1.2) rotate(-10deg)", offset: .4 },
    { transform: "translateY(1px) scale(.96) rotate(4deg)", offset: .75 },
    { transform: "translateY(0) scale(1)" },
  ], { duration: 580, easing: "cubic-bezier(.2,.7,.2,1)" });
  iconAnimations.set(icon, animation);

  const bounds = icon.getBoundingClientRect();
  const ripple = document.createElement("span");
  Object.assign(ripple.style, {
    position: "fixed", pointerEvents: "none", zIndex: "9999",
    left: `${bounds.left + bounds.width / 2 - 18}px`,
    top: `${bounds.top + bounds.height / 2 - 18}px`,
    width: "36px", height: "36px", borderRadius: "50%",
    border: "2px solid #d2b7ff", boxShadow: "0 0 14px #b48aff88",
  });
  document.body.appendChild(ripple);
  const glow = ripple.animate([
    { transform: "scale(.65)", opacity: .9 },
    { transform: "scale(1.8)", opacity: 0 },
  ], { duration: 580, easing: "ease-out" });
  glow.finished.then(() => ripple.remove(), () => ripple.remove());
}

const NAV_ITEMS = [
  { label: "Home", icon: House, path: "/tech-lead" },
  { label: "My Projects", icon: FolderKanban, path: "/tech-lead/projects" },
  { label: "Assign Tasks", icon: ClipboardCheck, path: "/tech-lead/assign-tasks" },
  { label: "My Profile", icon: UserRound, path: "/tech-lead/profile" },
];

function SidebarArtwork() {
  return <div className="tl-sidebar-art" aria-hidden="true">
    <svg className="tl-art-clipboard" viewBox="0 0 230 210" fill="none">
      <defs>
        <linearGradient id="tl-clip-fill" x1="50" y1="35" x2="170" y2="170" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d9b3ff"/><stop offset=".48" stopColor="#9b62d4"/><stop offset="1" stopColor="#502777"/>
        </linearGradient>
        <radialGradient id="tl-clip-halo">
          <stop stopColor="#b473ff" stopOpacity=".36"/><stop offset="1" stopColor="#9a55f0" stopOpacity="0"/>
        </radialGradient>
        <filter id="tl-clip-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5"/>
        </filter>
      </defs>
      <ellipse cx="113" cy="125" rx="110" ry="80" fill="url(#tl-clip-halo)"/>
      <ellipse cx="111" cy="173" rx="87" ry="20" stroke="#a35fe2" strokeWidth="3" opacity=".55" filter="url(#tl-clip-glow)"/>
      <ellipse cx="111" cy="173" rx="87" ry="20" stroke="#c18bff" strokeWidth="1.3" opacity=".7"/>
      <g transform="rotate(-10 109 106)">
        <rect x="58" y="39" width="102" height="133" rx="13" stroke="#b479fa" strokeWidth="7" opacity=".6" filter="url(#tl-clip-glow)"/>
        <rect x="58" y="39" width="102" height="133" rx="13" fill="#342044" stroke="url(#tl-clip-fill)" strokeWidth="4"/>
        <rect x="65" y="46" width="88" height="119" rx="8" fill="#402653" stroke="#8b57b5" strokeWidth="1.2"/>
        <path d="M89 39H129V51H89Z" fill="url(#tl-clip-fill)" stroke="#dbb5ff" strokeWidth="1.4"/>
        <path d="M100 39V33A9 9 0 0 1 118 33V39" fill="#a76cdb" stroke="#d9b3ff" strokeWidth="2"/>
        <circle cx="109" cy="33" r="3" fill="#432456"/>
        {[76, 103, 130].map((y) => <g key={y} stroke="#c99af5" strokeLinecap="round" strokeLinejoin="round">
          <path d={`M76 ${y}L80 ${y + 4}L87 ${y - 4}`} strokeWidth="2.8"/>
          <path d={`M97 ${y}H140`} strokeWidth="3" opacity=".8"/>
        </g>)}
      </g>
      <circle cx="155" cy="155" r="22" fill="#492963" stroke="#d5aaff" strokeWidth="3"/>
      <path d="M145 155L152 162L166 147" stroke="#e6cbff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
      <g fill="#d7b1ff"><path d="M185 72L187 78L193 80L187 82L185 88L183 82L177 80L183 78Z"/><circle cx="42" cy="117" r="2"/></g>
    </svg>
    <svg className="tl-art-waves" viewBox="0 0 240 76" preserveAspectRatio="none" fill="none">
      {Array.from({ length: 12 }, (_, i) => <path key={i}
        d={`M-20 ${18 + i * 4} C45 ${-25 + i * 4}, 104 ${92 + i * 2}, 160 ${45 + i * 3} S230 ${12 + i * 3}, 260 ${25 + i * 3}`}
        stroke="#ae73ed" strokeWidth="1.2" opacity={.55 - i * .025} />)}
    </svg>
  </div>;
}

function readUser() {
  try {
    return JSON.parse(
      localStorage.getItem("user") ||
      sessionStorage.getItem("user") ||
      "null"
    );
  } catch {
    return null;
  }
}

function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "silver"
      ? "silver"
      : "midnight";
  } catch {
    return "midnight";
  }
}

function token() {
  return (
    localStorage.getItem("token") ||
    sessionStorage.getItem("token")
  );
}

function dateLabel(value) {
  if (!value) return "Not set";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not set"
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

   
function NexusMark() {
  return (
    <svg
      className="tl-nexus-mark"
      viewBox="0 0 240 250"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Nexus ERP circuit tree logo"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Main central trunk and upper branches */}
        <path d="M120 235 V25" />
        <path d="M120 91 L78 49" />
        <path d="M120 91 L162 49" />

        {/* Curved upper side branches */}
        <path d="M120 150 L76 117 C57 103 49 88 49 77" />
        <path d="M120 150 L164 117 C183 103 191 88 191 77" />

        {/* Inner vertical branches */}
        <path d="M86 94 V130" />
        <path d="M154 94 V130" />

        {/* Horizontal branches */}
        <path d="M86 130 L25 130" />
        <path d="M154 130 L215 130" />

        {/* Lower curved branches */}
        <path d="M120 150 C96 143 79 150 65 165 L48 183" />
        <path d="M120 150 C144 143 161 150 175 165 L192 183" />

        {/* Root structure */}
        <path d="M120 150 V177 C120 193 111 204 96 212 C81 220 75 230 75 240" />
        <path d="M120 177 C120 193 129 204 144 212 C159 220 165 230 165 240" />
        <path d="M120 177 V247" />
        <path d="M96 212 C85 222 75 224 61 224 H43" />
        <path d="M144 212 C155 222 165 224 179 224 H197" />
      </g>

      {/* Hollow circular terminal nodes */}
      <g
        fill="var(--tl-logo-hole, #DDE3E8)"
        stroke="currentColor"
        strokeWidth="7"
      >
        <circle cx="120" cy="25" r="13" />
        <circle cx="78" cy="49" r="13" />
        <circle cx="162" cy="49" r="13" />
        <circle cx="49" cy="77" r="13" />
        <circle cx="191" cy="77" r="13" />
        <circle cx="86" cy="94" r="13" />
        <circle cx="154" cy="94" r="13" />
        <circle cx="25" cy="130" r="13" />
        <circle cx="215" cy="130" r="13" />
        <circle cx="48" cy="183" r="13" />
        <circle cx="192" cy="183" r="13" />
      </g>
    </svg>
  );
}


function TechLeadArtwork() {
  const icons = [
    [588, 383, 66], [622, 245, 65], [728, 127, 66],
    [940, 70, 74], [1147, 130, 66], [1277, 245, 66], [1319, 385, 66],
  ];
  const handShape = "M275 650 L580 480 C630 422 692 400 795 423 L798 350 C795 320 814 310 827 307 C800 255 840 235 848 235 C838 198 885 163 941 160 C1003 163 1045 200 1034 235 C1068 244 1078 274 1060 307 C1094 319 1100 350 1091 392 L1080 432 C1142 417 1196 398 1235 408 C1247 427 1205 463 1162 491 C1090 551 1020 612 927 637 L275 650 Z";
  const handOnly = "M275 650 L580 480 C630 422 692 400 795 423 C820 430 850 455 890 463 L1035 461 C1110 432 1196 398 1235 408 C1247 427 1205 463 1162 491 C1090 551 1020 612 927 637 L275 650 Z";
  const aboveHand = "M710 385 C710 358 760 336 800 324 L827 307 C800 255 840 235 848 235 C838 198 885 163 941 160 C1003 163 1045 200 1034 235 C1068 244 1078 274 1060 307 C1115 300 1198 309 1200 335 C1205 380 1120 414 1050 430 L1040 454 Q940 470 830 450 L815 424 C760 419 715 408 710 385 Z";
  return (
    <div className="tl-art" aria-hidden="true">
      <svg className="tl-art-scene" viewBox="0 0 1907 637" preserveAspectRatio="xMidYMid slice">
        <defs>
          <filter id="tl-art-soft-edge" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <mask id="tl-art-background" maskUnits="userSpaceOnUse" x="0" y="0" width="1907" height="637">
            <rect width="1907" height="637" fill="white" />
            <g fill="black" filter="url(#tl-art-soft-edge)">
              <path d={handShape} />
              <path d={aboveHand} />
              {icons.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r + 3} />)}
              <path d="M588 383 Q615 165 940 70 Q1240 110 1319 385" fill="none" stroke="black" strokeWidth="13" />
            </g>
          </mask>
          <mask id="tl-art-hand" maskUnits="userSpaceOnUse" x="0" y="0" width="1907" height="637">
            <path d={handOnly} fill="white" filter="url(#tl-art-soft-edge)" />
          </mask>
          <mask id="tl-art-above-hand" maskUnits="userSpaceOnUse" x="0" y="0" width="1907" height="637">
            <path d={aboveHand} fill="white" filter="url(#tl-art-soft-edge)" />
          </mask>
          {icons.map(([cx, cy, r], index) => (
            <mask key={cx} id={`tl-art-icon-${index}`} maskUnits="userSpaceOnUse" x="0" y="0" width="1907" height="637">
              <circle cx={cx} cy={cy} r={r} fill="white" filter="url(#tl-art-soft-edge)" />
            </mask>
          ))}
        </defs>
        <image href={techLeadHomeBanner} width="1907" height="637" mask="url(#tl-art-background)" />
        <path className="tl-art-connection" d="M588 383 Q605 204 728 127 Q815 70 940 70 Q1050 70 1147 130 Q1240 174 1277 245 Q1310 305 1319 385" pathLength="1" />
        <g className="tl-art-hand-reveal">
          <image href={techLeadHomeBanner} width="1907" height="637" mask="url(#tl-art-hand)" />
        </g>
        <g className="tl-art-center-reveal">
          <image href={techLeadHomeBanner} width="1907" height="637" mask="url(#tl-art-above-hand)" />
        </g>
        {icons.map(([cx], index) => (
          <g key={cx} className="tl-art-icon-reveal" style={{ "--icon-delay": `${1.3 + index * 0.24}s` }}>
            <image href={techLeadHomeBanner} width="1907" height="637" mask={`url(#tl-art-icon-${index})`} />
          </g>
        ))}
      </svg>
    </div>
  );
}
function EmptyState({ icon: Icon, title, message }) {
  return (
    <div className="tl-empty">
      <span className="tl-empty-icon">
        <Icon size={25} />
      </span>
      <strong>{title}</strong>
      <p>{message}</p>
    </div>
  );
}

export default function Home({
  profileMode = false,
  taskMode = false,
  projectsMode = false,
  userName,
  onNavigate,
  onLogout,
  onSwitchWelcome,
  onAssignTasks,
  onViewProjects,
  onViewDeadlines,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const activeLabel = profileMode ? "My Profile" : taskMode ? "Assign Tasks" : projectsMode ? "My Projects" : "Home";
  const user = readUser();

  const displayName = userName || user?.name || "Tech Lead";

  const [collapsed, setCollapsed] = useState(() =>
    window.matchMedia("(max-width: 850px)").matches
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState(readTheme);
  const [dashboardData, setDashboardData] = useState({
  stats: {
    totalProjects: 0,
    totalTeamMembers: 0,
    totalTeamLeads: 0,
  },
  projects: [],
  projectPreview: [],
  upcomingDeadlines: [],
  recentActivities: [],
  notifications: [],
});

 const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAllActivities, setShowAllActivities] = useState(false);
  const [showAllDeadlines, setShowAllDeadlines] = useState(false);
  const [error, setError] = useState("");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);

  useEffect(() => {
    if (!accountOpen) return;
    function closeOutside(event) {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setAccountOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Theme remains active in memory.
    }
  }, [theme]);

  useEffect(() => {
    if (profileMode || taskMode) return;
    const auth = token();

    if (!auth) {
      setLoading(false);
      setError("Please sign in again to view your assigned projects.");
      return;
    }

    const controller = new AbortController();

    async function fetchDashboard() {
      try {
        const response = await fetch(
          `${API_URL}/api/tech-lead/dashboard`,
          {
            headers: { Authorization: `Bearer ${auth}` },
            signal: controller.signal,
          }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.message ||
            `Dashboard API is not available (${response.status}).`
          );
        }

      setDashboardData({
  stats: data.stats || {
    totalProjects: 0,
    totalTeamMembers: 0,
    totalTeamLeads: 0,
  },
  projects: Array.isArray(data.projects) ? data.projects : [],
  projectPreview: Array.isArray(data.projectPreview)
    ? data.projectPreview
    : [],
  upcomingDeadlines: Array.isArray(data.upcomingDeadlines)
    ? data.upcomingDeadlines
    : [],
  recentActivities: Array.isArray(data.recentActivities)
    ? data.recentActivities
    : [],
  notifications: Array.isArray(data.notifications)
    ? data.notifications
    : [],
});

setProjects(Array.isArray(data.projects) ? data.projects : []);
        setError("");
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message || "Unable to load dashboard data.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchDashboard();
    return () => controller.abort();
  }, [profileMode, taskMode, projectsMode]);

 
  const totals = {
  projects: Number(dashboardData.stats?.totalProjects ?? 0),
  members: Number(dashboardData.stats?.totalTeamMembers ?? 0),
  leads: Number(dashboardData.stats?.totalTeamLeads ?? 0),
};
const deadlines = Array.isArray(dashboardData.upcomingDeadlines)
  ? dashboardData.upcomingDeadlines
  : [];
    

  function go(label, path) {
  setNoticeOpen(false);
  setMobileOpen(false);
  onNavigate?.(label);

  if (path) navigate(path);
}


  return (
    <div
      className={`tl-dashboard ${collapsed ? "tl-collapsed" : ""} ${mobileOpen ? "tl-mobile-open" : ""}`}
      data-theme={theme}
      onClickCapture={animateClickedIcon}
    >
      <aside className="tl-sidebar">
        <div className="tl-brand">
          <button
            className="tl-menu-button"
            onClick={() => {
  if (window.matchMedia("(max-width: 760px)").matches) {
    setMobileOpen(false);
  } else {
    setCollapsed((value) => !value);
  }
}}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Menu size={23} />
          </button>

          {!collapsed && (
            <div className="tl-brand-lockup">
              <NexusMark />
              <div>
                <strong>NEXUS.<em>erp</em></strong>
                <small>TECH LEAD PORTAL</small>
              </div>
            </div>
          )}
        </div>

        <nav className="tl-nav" aria-label="Tech Lead navigation">
          {NAV_ITEMS.map(({ label, icon: Icon, path }) => (
            <button
              key={label}
              className={label === activeLabel ? "tl-active" : ""}
              onClick={() => go(label, path)}
              title={collapsed ? label : undefined}
              aria-current={label === activeLabel ? "page" : undefined}
            >
              <Icon size={22} />
              {!collapsed && <span>{label}</span>}
            </button>
          ))}
        </nav>

        {!collapsed && <SidebarArtwork />}

       
      </aside>
      {mobileOpen && (
  <button
    type="button"
    className="tl-mobile-backdrop"
    aria-label="Close navigation"
    onClick={() => setMobileOpen(false)}
  />
)}

      <main className="tl-main">
        <header className="tl-topbar">
          <button
  type="button"
  className="tl-mobile-menu-button"
  aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
  aria-expanded={mobileOpen}
  onClick={() => {
  setMobileOpen((value) => {
    const next = !value;

    if (next) {
      setCollapsed(false);
    }

    return next;
  });
}}
>
  <Menu size={22} />
</button>
         <div className="tl-topbar-spacer"></div>

          <div className="tl-top-actions">
            <div className="tl-notice-wrap">
              <button
                className="tl-round-button"
                aria-label="Notifications"
                onClick={() => setNoticeOpen((value) => !value)}
              >
                <Bell size={19} />
              </button>

              {noticeOpen && (
  <div className="tl-notice-pop">
    <strong>Notifications</strong>

    {loading ? (
      <p>Loading notifications...</p>
    ) : dashboardData.notifications.length > 0 ? (
      <div className="tl-notification-list">
        {dashboardData.notifications.map((notification) => (
          <div
            className="tl-notification-item"
            key={notification.notificationId}
          >
            <strong>{notification.type}</strong>
            <p>{notification.message}</p>
            <small>{dateLabel(notification.createdAt)}</small>

            {!notification.readAt && (
              <span className="tl-notification-unread">New</span>
            )}
          </div>
        ))}
      </div>
    ) : (
      <p>No new notifications.</p>
    )}
  </div>
)}
            </div>

            <button
              className="tl-round-button tl-theme-toggle"
              onClick={() =>
                setTheme((value) =>
                  value === "midnight" ? "silver" : "midnight"
                )
              }
              aria-label={`Switch to ${
                theme === "midnight" ? "Ice Silver sun" : "Midnight moon"
              } theme`}
              title={
                theme === "midnight"
                  ? "Switch to Ice Silver"
                  : "Switch to Midnight"
              }
            >
              {theme === "midnight" ? (
                <Moon size={19} />
              ) : (
                <Sun size={20} />
              )}
            </button>

            <span className="tl-top-divider" />

            {taskMode || profileMode || projectsMode ? <div className="tl-account-wrap" ref={accountRef}>
              <button className="tl-user-chip" onClick={() => setAccountOpen((open) => !open)}
                aria-expanded={accountOpen} aria-label={`Account menu for ${displayName}`}>
                <span className="tl-user-avatar">{user?.profileImage
                  ? <img src={user.profileImage} alt="" /> : <UserRound size={18} />}</span>
                <span className="tl-account-name"><b>{displayName}</b><small>Tech Lead</small></span>
                <ChevronDown size={15} />
              </button>
                            {accountOpen && (
                <div className="tl-account-menu">
                  <button
                    onClick={() => {
                      setAccountOpen(false);
                      go("My Profile", "/tech-lead/profile");
                    }}
                  >
                    <UserRound size={16} />
                    My Profile
                  </button>
                </div>
              )}
            </div> : <button
              className="tl-user-chip"
              onClick={() => go("My Profile", "/tech-lead/profile")}
            >
              <span className="tl-user-avatar">
                <UserRound size={18} />
              </span>
              <b>{displayName}</b>
              <ChevronDown size={15} />
            </button>}
          </div>
        </header>

        <div className="tl-page-enter" key={location.pathname}>
        {profileMode ? <TechLeadProfile /> : taskMode ? <TaskStudio /> : projectsMode ? <ProjectWorkspace projects={projects} loading={loading} error={error} /> : <>
        <div className="tl-action-row">
          <button
            className="tl-primary-button"
            onClick={() =>
              onAssignTasks
                ? onAssignTasks()
                : go("Assign Tasks", "/tech-lead/assign-tasks")
            }
          >
            <ClipboardCheck size={18} />
            Assign Tasks
          </button>

          <button
            className="tl-secondary-button"
            onClick={() =>
              navigate("/welcome")
            }
          >
            <ArrowLeftRight size={18} />
            Switch to Welcome Page
          </button>
        </div>

        <section className="tl-welcome-card">
          <svg className="tl-welcome-waves" viewBox="0 0 1000 180" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="tl-welcome-wave-color" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#a979ef" stopOpacity="0.04" />
                <stop offset="0.48" stopColor="#a979ef" stopOpacity="0.16" />
                <stop offset="0.72" stopColor="#c896ff" stopOpacity="0.38" />
                <stop offset="0.87" stopColor="#c896ff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path fill="url(#tl-welcome-wave-color)" d="M-20 158 C115 105 240 185 390 150 S560 105 690 133 S800 155 890 112 L890 124 C800 166 765 158 690 145 S560 119 390 158 S115 114 -20 162 Z" />
            <path fill="url(#tl-welcome-wave-color)" opacity="0.45" d="M-20 174 C130 123 225 192 390 162 S560 120 690 147 S800 164 890 127 L890 135 C800 172 765 170 690 154 S560 127 390 168 S130 130 -20 178 Z" />
          </svg>
          <div className="tl-welcome-copy">
            <h1>
              Welcome, <span>{displayName}</span>{" "}
              <span className="tl-wave">👋</span>
            </h1>
            <p>
              Oversee projects, manage deadlines and monitor team progress.
            </p>
          </div>

          <TechLeadArtwork />
        </section>

        <section className="tl-stats" aria-label="Dashboard overview">
          <article className="tl-stat tl-stat-projects">
            <span className="tl-stat-icon">
              <FolderKanban size={30} />
            </span>
            <div>
              <small>Total Projects</small>
              <strong>{loading ? "—" : totals.projects}</strong>
            </div>
          </article>

          <article className="tl-stat tl-stat-members">
            <span className="tl-stat-icon">
              <Users size={31} />
            </span>
            <div>
              <small>Total Team Members</small>
              <strong>{loading ? "—" : totals.members}</strong>
            </div>
          </article>

          <article className="tl-stat tl-stat-leads">
            <span className="tl-stat-icon">
              <UserCog size={30} />
            </span>
            <div>
              <small>Total Team Leads</small>
              <strong>{loading ? "—" : totals.leads}</strong>
            </div>
          </article>
        </section>

        <div className="tl-content-grid">
          <section className="tl-card">
            <div className="tl-card-heading">
              <h2>
                <FolderKanban size={21} />
                My Projects
              </h2>
              <button
                className="tl-view-all"
                onClick={() =>
                  onViewProjects
                    ? onViewProjects()
                    : go("My Projects", "/tech-lead/projects")
                }
              >
               View All <ArrowRight size={16} />
              </button>
            </div>

            {loading ? (
              <EmptyState
                icon={FolderKanban}
                title="Loading projects"
                message="Fetching your assigned project information."
              />
            ) : projects.length ? (
              <div className="tl-project-list">
                {(dashboardData.projectPreview.length
  ? dashboardData.projectPreview
  : projects.slice(0, 3)
).map((project, i) => (
                 <article
  className="tl-project-item"
  key={project.project_id || project.projectId || i}
  onClick={() =>
    navigate("/tech-lead/projects", {
      state: { selectedProjectId: project.project_id || project.projectId },
    })
  }
  style={{ cursor: "pointer" }}
>
                    <span className="tl-project-icon">
                      <FolderKanban size={24} />
                    </span>

                    <div className="tl-project-info">
                      <strong>
                        {project.project_name ||
                          project.projectName ||
                          "Untitled project"}
                      </strong>
                      <p>
                        {project.project_id || project.projectId || "Project"}
                      </p>
                      <small>
  Team Lead: {project.teamLeads?.[0]?.name || "Not assigned"}
</small>
                      <small>
                        <CalendarDays size={13} />
                        Deadline: {dateLabel(project.deadline)}
                      </small>
                    </div>

                    <span className="tl-status">
                      {String(project.status || "Active").replaceAll("_", " ")}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FolderKanban}
                title="No project information yet"
                message={
                  error || "Your assigned projects will appear here."
                }
              />
            )}
          </section>

          <section className="tl-card">
            <div className="tl-card-heading">
              <h2>
                <CalendarDays size={21} />
                Upcoming Deadlines
              </h2>
              {deadlines.length > 3 && (
  <button
    className="tl-view-all"
    onClick={() => setShowAllDeadlines((value) => !value)}
  >
    {showAllDeadlines ? "Show Less" : "View More"}
    <ArrowRight size={16} />
  </button>
)}
            </div>

            {deadlines.length ? (
              <div className="tl-deadline-list">
                {(showAllDeadlines ? deadlines : deadlines.slice(0, 3)).map((item) => (
                  <article className="tl-deadline-item" key={item.id}>
  <div>
    <strong>{item.taskName}</strong>
    <p>
      Project: {item.projectName || "Project"} · Team Lead:{" "}
      {item.teamLeadName || "Not assigned"}
    </p>
  </div>

  <span className="tl-deadline-date">
    <CalendarDays size={15} />
    {dateLabel(item.deadline)}
  </span>
</article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Clock3}
                title="No upcoming deadlines"
                message="Upcoming project and phase deadlines will appear here."
              />
            )}
          </section>
        </div>

        <section className="tl-card tl-activity-card">
          <div className="tl-card-heading">
            <h2>
              <Activity size={22} />
              Recent Team Activity
            </h2>
            <div className="tl-activity-actions">
  <span className="tl-activity-note">
    Project updates &amp; submissions
  </span>

   {dashboardData.recentActivities.length > 5 && (
  <button
    className="tl-view-all-btn"
    onClick={() => setShowAllActivities((prev) => !prev)}
  >
    {showAllActivities ? "Show Less" : "View All"}
  </button>
)}
</div>
          </div>

                   {loading ? (
            <EmptyState
              icon={Activity}
              title="Loading team activity"
              message="Fetching recent project updates and submissions."
            />
          ) : dashboardData.recentActivities.length > 0 ? (
            <div className="tl-project-list">
              {dashboardData.recentActivities
  .slice(0, showAllActivities ? dashboardData.recentActivities.length : 5)
  .map((activity) => (
                <article className="tl-project-item" key={activity.id}>
                  <span className="tl-project-icon">
                    <CheckCircle2 size={22} />
                  </span>

                  <div className="tl-project-info">
                    <strong>{activity.message}</strong>

                    <p>
                      {activity.projectName || "Project update"}
                    </p>

                    <small>
                      <CalendarDays size={13} />
                      {dateLabel(activity.createdAt)}
                    </small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Activity}
              title="No recent team activity"
              message="Team updates, task changes and proof submissions will appear here."
            />
          )}
        </section>
        </>}
        </div>
      </main>
    </div>
  );
}
