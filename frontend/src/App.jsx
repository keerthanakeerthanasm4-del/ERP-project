

import HODDashboard from "./HOD/HOD pages/HODDashboard.jsx";
import TeamLeadDashboard from "./TEAMLEAD/TeamLeadDashboard.jsx";
import { Navigate, Route, Routes } from "react-router-dom";
import { saveLogin } from "./pages/nexusAuth.js";
import "./App.css";
import Dashboard, { RoleDashboard } from "./Dashboard";
import ProjectLeadDashboard from "./PROJECTLEAD/jsx/ProjectLeadDashboard.jsx";
import ProjectDetails from "./PROJECTLEAD/jsx/ProjectDetails.jsx";
import ProjectLeadProfile from "./PROJECTLEAD/jsx/ProjectLeadProfile.jsx";
import ProjectLeadCover from "./PROJECTLEAD/jsx/ProjectLeadCover.jsx";
import ProjectLeadLayout from "./PROJECTLEAD/jsx/ProjectLeadLayout.jsx";
import { ProjectLeadProjects } from "./PROJECTLEAD/jsx/ProjectLeadSections.jsx";
import ProjectLeadMeetings from "./PROJECTLEAD/jsx/ProjectLeadMeetings.jsx";
import Home from "./pages/LandingPage";
import CreateProject from "./PROJECTLEAD/jsx/CreateProject.jsx";
import TechLeadHome from "./TECHLEAD/Home.jsx";
import TeamMemberDashboard, { TeamMemberTasks } from "./TEAMMEMB/Home.jsx";
import TeammemberChecklist from "./TEAMMEMB/Checklist.jsx"; 
import TeamMemberSubmissionHistory, { TeamMemberPageLayout } from "./TEAMMEMB/SubmissionHistory.jsx";
import TeamMemberProfile from "./TEAMMEMB/profile.jsx";
import Notifications from "./TEAMMEMB/Notifications.jsx";
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home saveLogin={saveLogin} />} />
      <Route path="/login" element={<Home saveLogin={saveLogin} />} />
      <Route path="/register" element={<Home saveLogin={saveLogin} />} />
      <Route path="/dashboard" element={<RoleDashboard />} />
      <Route path="/team-lead" element={<TeamLeadDashboard />} />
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
      <Route path="/tech-lead/profile" element={<TechLeadHome profileMode />} />
      <Route path="/tech-lead/projects" element={<TechLeadHome projectsMode />} />
      <Route path="/tech-lead/assign-tasks" element={<TechLeadHome taskMode />} />

      <Route path="/project-lead/welcome" element={<ProjectLeadCover />} />
      <Route path="/project-lead" element={<ProjectLeadLayout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<ProjectLeadDashboard />} />
        <Route path="projects" element={<ProjectLeadProjects />} />
        <Route path="meetings" element={<ProjectLeadMeetings />} />
        <Route path="profile" element={<ProjectLeadProfile />} />
        <Route path="create-project" element={<CreateProject />} />
        <Route path="projects/:projectId" element={<ProjectDetails />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
