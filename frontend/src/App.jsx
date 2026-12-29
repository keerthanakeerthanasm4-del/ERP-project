

import HODDashboard from "./HOD/HOD pages/HODDashboard.jsx";
import { Navigate, Route, Routes } from "react-router-dom";
import "./App.css";
import Dashboard from "./Dashboard";
import ProjectLeadDashboard from "./PROJECTLEAD/jsx/ProjectLeadDashboard.jsx";
import ProjectDetails from "./PROJECTLEAD/jsx/ProjectDetails.jsx";
import ProjectLeadProfile from "./PROJECTLEAD/jsx/ProjectLeadProfile.jsx";
import ProjectLeadCover from "./PROJECTLEAD/jsx/ProjectLeadCover.jsx";
import ProjectLeadLayout from "./PROJECTLEAD/jsx/ProjectLeadLayout.jsx";
import { ProjectLeadProjects } from "./PROJECTLEAD/jsx/ProjectLeadSections.jsx";
import ProjectLeadMeetings from "./PROJECTLEAD/jsx/ProjectLeadMeetings.jsx";
import Home from "./pages/LandingPage";
import TechLeadHome from "./TECHLEAD/Home.jsx";
import TeamMemberDashboard, { TeamMemberTasks } from "./TEAMMEMB/Home.jsx";
import TeammemberChecklist from "./TEAMMEMB/Checklist.jsx"; 
import TeamMemberSubmissionHistory, { TeamMemberPageLayout } from "./TEAMMEMB/SubmissionHistory.jsx";
import TeamMemberProfile from "./TEAMMEMB/profile.jsx";
import Notifications from "./TEAMMEMB/Notifications.jsx";
/* =========================================================
   EXISTING LOGIN STORAGE — UNCHANGED
========================================================= */

function saveLogin(data, rememberMe, navigate) {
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

/* =========================================================
   MAIN ERP APP
========================================================= */
function RoleDashboard() {
  let storedUser;

  try {
    storedUser = JSON.parse(
      localStorage.getItem("user") ||
      sessionStorage.getItem("user") ||
      "null"
    );
  } catch {
    return <Navigate to="/login" replace />;
  }

  if (storedUser?.role === "HOD") return <HODDashboard />;
  if (storedUser?.role === "TECH_LEAD") {
  return <Navigate to="/tech-lead" replace />;
}
if (storedUser?.role === "TEAM_MEMBER") return <Navigate to="/team-member/dashboard" replace />;
  if (storedUser?.role === "PROJECT_LEAD") return <Navigate to="/project-lead/dashboard" replace />;
  if (!storedUser) return <Navigate to="/login" replace />;
  return <Dashboard />;
}
/* -------------------------------------------------------
   APP ROUTES
------------------------------------------------------- */


export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home saveLogin={saveLogin} />} />
      <Route path="/login" element={<Home saveLogin={saveLogin} />} />
      <Route path="/register" element={<Home saveLogin={saveLogin} />} />
      <Route path="/dashboard" element={<RoleDashboard />} />
      <Route path="/welcome" element={<Dashboard />} />

      <Route path="/team-member" element={<Navigate to="/team-member/dashboard" replace />} />
      <Route path="/team-member/dashboard" element={<TeamMemberDashboard />} />
      <Route path="/team-member/task" element={<TeamMemberTasks />} />
      <Route path="/team-member/checklist" element={<TeammemberChecklist />} />
      <Route path="/team-member/submissionhistory" element={<TeamMemberSubmissionHistory />} />
      <Route path="/team-member/profile" element={<TeamMemberPageLayout active="Profile"><TeamMemberProfile /></TeamMemberPageLayout>} />
      <Route path="/team-member/notifications" element={<TeamMemberPageLayout active="Notifications"><Notifications /></TeamMemberPageLayout>} />

      <Route path="/hod" element={<HODDashboard />} />
      <Route path="/tech-lead" element={<TechLeadHome />} />

      <Route path="/project-lead/welcome" element={<ProjectLeadCover />} />
      <Route path="/project-lead" element={<ProjectLeadLayout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<ProjectLeadDashboard />} />
        <Route path="projects" element={<ProjectLeadProjects />} />
        <Route path="meetings" element={<ProjectLeadMeetings />} />
        <Route path="profile" element={<ProjectLeadProfile />} />
        <Route path="create-project" element={<Navigate to="/project-lead/projects" replace />} />
        <Route path="projects/:projectId" element={<ProjectDetails />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
