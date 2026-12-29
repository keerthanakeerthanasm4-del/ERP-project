
import { useCallback, useState, useEffect, useRef } from "react";
import { API_URL } from "../../api.js";
import nexusLogo from "../../assets/nexus-logo.png";

import HODProjects from "./HODProjects";
import CreateProjectLead from "./CreateProjectLead.jsx";
import HODProfile from "./HODProfile.jsx";
import HODMeetings from "./HODMeetings.jsx";
import HODNotifications, { useHodNotifications } from "./HODNotifications.jsx";

import {
  LayoutDashboard,
  UserRound,
  CalendarDays,
  Folder,
  UserPlus,
  LogOut,
  Bell,
  BellRing,
  Clock,
  Plus,
  ArrowRight,
  ShieldCheck,
  Music2,
  VolumeX,
  Cpu,
  Bot,
  X
} from "lucide-react";

import "../HOD styles/HODDashboard.css";


// =====================================
// AUTH HEADERS
// =====================================

const getHodAuthHeaders = () => {
  const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token");

  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
};

// =====================================
// LOGIN REDIRECT
// =====================================

const redirectToLogin = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("user");

  window.location.replace("/login");
};

// =====================================
// COMMON HELPERS
// =====================================

const normalize = (value) => {
  const normalizedValue =
    value && typeof value === "object"
      ? value.project_name ||
        value.projectName ||
        value.name ||
        value.project_id ||
        value.id
      : value;

  return String(normalizedValue || "")
    .trim()
    .toLowerCase();
};

const getMeetingId = (meeting) =>
  meeting.meeting_id ||
  meeting.meetingId ||
  meeting.id;

const getProjectLeadApproval = (meeting) =>
  meeting.project_lead_approval_status ||
  meeting.projectLeadApprovalStatus ||
  meeting.project_lead_status ||
  meeting.projectLeadStatus ||
  meeting.project_lead_approval ||
  meeting.projectLeadApproval ||
  "";

const hasProjectLeadApproved = (meeting) => {
  // Requests created by a Project Lead are already ready for HOD review.
  if (meeting.requestedByPLId != null) return true;
  const leadStatus = normalize(getProjectLeadApproval(meeting)).replace(/[\s-]+/g, "_");
  if (leadStatus) return ["approved", "accepted", "project_lead_approved"].includes(leadStatus);
  const status = normalize(meeting.status).replace(/[\s-]+/g, "_");
  return ["approved", "fixed", "confirmed", "pending_hod", "awaiting_hod", "project_lead_approved", "approved_by_project_lead"].includes(status);
};

const isAwaitingHodDecision = (meeting) => {
  const status = normalize(meeting.status).replace(/[\s-]+/g, "_");
  if (!hasProjectLeadApproved(meeting)) return false;
  const hodStatus = normalize(
    meeting.hod_approval_status || meeting.hodApprovalStatus || meeting.hod_status
  ).replace(/[\s-]+/g, "_");

  if (hodStatus) return ["pending", "pending_hod", "awaiting_hod"].includes(hodStatus);
  return ["pending", "pending_hod", "awaiting_hod", "project_lead_approved", "approved_by_project_lead"].includes(status);
};

const getHodStatusLabel = (meeting) => {
  const status = normalize(meeting.status);
  if (!hasProjectLeadApproved(meeting)) return "Awaiting Project Lead";
  if (isAwaitingHodDecision(meeting)) return "Pending";
  if (["approved", "fixed", "confirmed"].includes(status)) return "Fixed";
  if (status === "rejected") return "Rejected";
  return meeting.status || "Pending";
};

const getMeetingStartTime = (meeting) =>
  meeting.startTime ||
  meeting.start_time ||
  meeting.meeting_start_time ||
  meeting.from_time ||
  "";

const getMeetingEndTime = (meeting) =>
  meeting.endTime ||
  meeting.end_time ||
  meeting.meeting_end_time ||
  meeting.to_time ||
  "";

const getMeetingRawDate = (meeting) =>
  meeting.date ||
  meeting.meetingDate ||
  meeting.meeting_date ||
  meeting.scheduledDate ||
  meeting.scheduled_date ||
  meeting.meeting_datetime ||
  "";

// =====================================
// DASHBOARD
// =====================================

function HODDashboard() {
  const logoutDialogRef = useRef(null);
  const hodNotifications = useHodNotifications();
  const [notificationProjectId, setNotificationProjectId] = useState(null);
  const [activePage, setActivePage] = useState("Dashboard");
  const [hodTheme, setHodTheme] = useState(() => {
    try { return localStorage.getItem("nexus-theme") === "marigold" ? "marigold" : "lumen"; }
    catch { return "lumen"; }
  });
  const [musicOn, setMusicOn] = useState(false);
  const [astronautWaving, setAstronautWaving] = useState(false);
  const ambientRef = useRef(null);
  const [openCreateMeeting, setOpenCreateMeeting] = useState(false);
  const [meetingInitialSection, setMeetingInitialSection] =
    useState("today");

  const [profileImage, setProfileImage] = useState(
    localStorage.getItem("hodProfileImage") || null
  );

  const [meetings, setMeetings] = useState([]);
  const [projects, setProjects] = useState([]);

  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [projectTeamOpen, setProjectTeamOpen] = useState(false);

  const [projectsLoading, setProjectsLoading] = useState(true);

  useEffect(() => {
    if (!selectedProject) return;
    const latest = projects.find((item) => item.project_id === selectedProject.project_id);
    if (latest && latest !== selectedProject) setSelectedProject(latest);
  }, [projects, selectedProject]);

  useEffect(() => {
    document.documentElement.dataset.theme = hodTheme;
    try { localStorage.setItem("nexus-theme", hodTheme); } catch {}
    const onTheme = (event) => setHodTheme(event.detail === "marigold" ? "marigold" : "lumen");
    window.addEventListener("nexus:theme", onTheme);
    return () => window.removeEventListener("nexus:theme", onTheme);
  }, [hodTheme]);

  useEffect(() => {
    const audio = ambientRef.current;
    if (!audio) return;
    let enabled = true;
    try { enabled = localStorage.getItem("nexus-music") !== "off"; } catch {}
    if (!enabled) return;
    const start = () => { audio.play().catch(() => {}); };
    const onGesture = (event) => {
      if (event.target?.closest?.(".hod-music-toggle")) return;
      try { if (localStorage.getItem("nexus-music") === "off") return; } catch {}
      if (audio.paused) start();
    };
    start();
    window.addEventListener("pointerdown", onGesture);
    window.addEventListener("keydown", onGesture);
    return () => {
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("keydown", onGesture);
      audio.pause();
    };
  }, []);

  const toggleAmbientMusic = async () => {
    const audio = ambientRef.current;
    if (!audio) return;
    if (musicOn) {
      audio.pause();
      setMusicOn(false);
      try { localStorage.setItem("nexus-music", "off"); } catch {}
      return;
    }
    try {
      await audio.play();
      setMusicOn(true);
      try { localStorage.setItem("nexus-music", "on"); } catch {}
    } catch { setMusicOn(false); }
  };

  // =====================================
  // DATE HELPERS
  // =====================================

  const getLocalDate = () => {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  const getMeetingDate = (meeting) => {
    const rawDate = getMeetingRawDate(meeting);

    if (!rawDate) return "";

    const value = String(rawDate).trim();

    // ISO date: YYYY-MM-DD
    const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (isoMatch) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }

    // DD/MM/YYYY or DD-MM-YYYY
    const otherMatch = value.match(
      /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/
    );

    if (otherMatch) {
      const day = String(otherMatch[1]).padStart(2, "0");
      const month = String(otherMatch[2]).padStart(2, "0");
      const year = otherMatch[3];

      return `${year}-${month}-${day}`;
    }

    // Fallback for valid date strings
    const parsedDate = new Date(value);

    if (!Number.isNaN(parsedDate.getTime())) {
      const year = parsedDate.getFullYear();
      const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
      const day = String(parsedDate.getDate()).padStart(2, "0");

      return `${year}-${month}-${day}`;
    }

    return "";
  };

  // =====================================
  // TIME HELPERS
  // =====================================

  const getTimeMinutes = (time) => {
    if (!time) return null;

    const value = String(time).trim();

    const match = value.match(
      /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i
    );

    if (!match) return null;

    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const period = match[3]?.toUpperCase();

    if (minutes > 59) return null;

    if (period) {
      if (hours < 1 || hours > 12) return null;

      if (period === "PM" && hours < 12) {
        hours += 12;
      } else if (period === "AM" && hours === 12) {
        hours = 0;
      }
    } else if (hours > 23) {
      return null;
    }

    return hours * 60 + minutes;
  };

  const formatMinutes = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    const period = hours >= 12 ? "PM" : "AM";
    const displayHour = hours % 12 || 12;

    return `${displayHour}:${String(mins).padStart(2, "0")} ${period}`;
  };

  const formatTime = (time) => {
    if (!time) return "";

    const minutes = getTimeMinutes(time);

    if (minutes === null) return String(time);

    return formatMinutes(minutes);
  };

  // =====================================
  // GET TEAM / PROJECT NAME
  // =====================================

  const getTeamName = (meeting) => {
    if (!meeting) return "Team";

    const relatedProject =
      meeting.project ||
      meeting.projectName ||
      meeting.project_name ||
      meeting.project_id ||
      meeting.projectId;

    const project =
      relatedProject && typeof relatedProject === "object"
        ? relatedProject.project_name ||
          relatedProject.projectName ||
          relatedProject.name ||
          relatedProject.project_id
        : relatedProject;

    return (
      meeting.team ||
      meeting.team_name ||
      meeting.projectName ||
      meeting.project_name ||
      project ||
      "Team"
    );
  };

  // =====================================
  // GET TODAY'S MEETING TIME SLOTS
  // =====================================

  const getTodayTimeBlocks = () => {
    const today = getLocalDate();

    const DAY_START = 8 * 60;
    const DAY_END = 17 * 60;

    const todayMeetings = meetings
      .filter((meeting) => {
        if (getMeetingDate(meeting) !== today) {
          return false;
        }

        if (normalize(meeting.status) === "rejected") {
          return false;
        }

        return true;
      })
      .map((meeting) => {
        const start = getTimeMinutes(getMeetingStartTime(meeting));
        const end = getTimeMinutes(getMeetingEndTime(meeting));

        if (
          start === null ||
          end === null ||
          end <= start ||
          start >= DAY_END ||
          end <= DAY_START
        ) {
          return null;
        }

        return {
          start: Math.max(start, DAY_START),
          end: Math.min(end, DAY_END),
          title: meeting.title || "Scheduled Meeting"
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.start - b.start);

    const blocks = [];
    let currentTime = DAY_START;

    todayMeetings.forEach((meeting) => {
      if (meeting.start > currentTime) {
        blocks.push({
          type: "available",
          start: currentTime,
          end: meeting.start
        });
      }

      if (meeting.end > currentTime) {
        blocks.push({
          type: "booked",
          start: Math.max(meeting.start, currentTime),
          end: meeting.end,
          title: meeting.title
        });

        currentTime = meeting.end;
      }
    });

    if (currentTime < DAY_END) {
      blocks.push({
        type: "available",
        start: currentTime,
        end: DAY_END
      });
    }

    return blocks;
  };

  const timeBlocks = getTodayTimeBlocks();

  // =====================================
  // FETCH PROJECTS
  // =====================================

  const fetchHODProjects = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_URL}/api/hod/projects`,
        {
          headers: getHodAuthHeaders()
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        redirectToLogin();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch projects");
      }

      const projectList = Array.isArray(data)
        ? data
        : data.projects || [];

      const formattedProjects = projectList.map((project) => {
        const name =
          project.project_name ||
          project.projectName ||
          project.name ||
          "Unnamed Project";

        let icon = <Bot />;

        if (name.toLowerCase().includes("qr")) {
          icon = <ShieldCheck />;
        } else if (name.toLowerCase().includes("erp")) {
          icon = <Cpu />;
        }

        const status = project.status || "Not available";
        const projectPhases = project.phases || [];

        return {
          ...project,
          name,
          status,
          phases: projectPhases,
          icon
        };
      });

      setProjects(formattedProjects);
    } catch (error) {
      console.error("HOD Projects Error:", error);
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  // =====================================
  // FETCH MEETINGS
  // =====================================

  const fetchHODMeetings = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_URL}/api/hod/meetings`,
        {
          headers: getHodAuthHeaders()
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        redirectToLogin();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch meetings");
      }

      // Supports both array responses and { meetings: [...] }
      const meetingList = Array.isArray(data)
        ? data
        : Array.isArray(data.meetings)
          ? data.meetings
          : Array.isArray(data.data)
            ? data.data
            : [];

      console.log("HOD meetings received:", meetingList);

      setMeetings(meetingList);
    } catch (error) {
      console.error("HOD meetings error:", error);
    }
  }, []);

  // =====================================
  // REFRESH DASHBOARD DATA
  // =====================================

  useEffect(() => {
    const refreshDashboardData = () => {
      fetchHODProjects();
      fetchHODMeetings();
    };

    const refreshMeetings = () => {
      fetchHODMeetings();
    };

    refreshDashboardData();

    const interval = window.setInterval(
      refreshDashboardData,
      15000
    );

    window.addEventListener("focus", refreshDashboardData);
    window.addEventListener("hodMeetingsUpdated", refreshMeetings);

    return () => {
      window.clearInterval(interval);

      window.removeEventListener("focus", refreshDashboardData);
      window.removeEventListener("hodMeetingsUpdated", refreshMeetings);
    };
  }, [fetchHODMeetings, fetchHODProjects]);

  // =====================================
  // SYNCHRONIZE PROFILE IMAGE
  // =====================================

  useEffect(() => {
    const syncProfileImage = () => {
      setProfileImage(
        localStorage.getItem("hodProfileImage") || null
      );
    };

    window.addEventListener("profileImageUpdated", syncProfileImage);

    return () => {
      window.removeEventListener(
        "profileImageUpdated",
        syncProfileImage
      );
    };
  }, []);

  // =====================================
  // APPROVE OR REJECT MEETING
  // =====================================

  const updateMeetingStatus = async (meetingId, newStatus) => {
    if (!meetingId) {
      window.alert("Meeting ID is missing.");
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/api/hod/meetings/${meetingId}/status`,
        {
          method: "PATCH",
          headers: {
            ...getHodAuthHeaders(),
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            status: newStatus
          })
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        redirectToLogin();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update meeting status."
        );
      }

      await fetchHODMeetings();
    } catch (error) {
      console.error("Update meeting status:", error);

      window.alert(
        error.message || "Unable to update meeting status."
      );
    }
  };

  // =====================================
  // SIDEBAR NAVIGATION
  // =====================================

  const navigation = [
    { name: "Dashboard", icon: <LayoutDashboard /> },
    { name: "Profile", icon: <UserRound /> },
    { name: "Meetings", icon: <CalendarDays /> },
    { name: "Projects", icon: <Folder /> },
    { name: "Create Project Lead", icon: <UserPlus /> }
  ];

  const openMeetingsPage = (
    createForm = false,
    section = "today"
  ) => {
    setOpenCreateMeeting(createForm);
    setMeetingInitialSection(section);
    setActivePage("Meetings");
  };

  // =====================================
  // GET UPCOMING MEETINGS
  // =====================================

  const getUpcomingMeetings = () => {
    const today = getLocalDate();
    const now = new Date();

    const currentMinutes =
      now.getHours() * 60 + now.getMinutes();

    return meetings
      .map((meeting) => ({
        ...meeting,
        normalizedDate: getMeetingDate(meeting)
      }))
      .filter((meeting) => {
        if (!meeting.normalizedDate) return false;

        if (!hasProjectLeadApproved(meeting)) return false;

        if (normalize(meeting.status) === "rejected") {
          return false;
        }

        // All future-date meetings
        if (meeting.normalizedDate > today) {
          return true;
        }

        // Today's meeting remains upcoming until its end time
        if (meeting.normalizedDate === today) {
          const end = getTimeMinutes(
            getMeetingEndTime(meeting)
          );

          return end !== null && end > currentMinutes;
        }

        // Hide meetings from previous dates
        return false;
      })
      .sort((a, b) => {
        if (a.normalizedDate !== b.normalizedDate) {
          return a.normalizedDate.localeCompare(b.normalizedDate);
        }

        const firstTime =
          getTimeMinutes(getMeetingStartTime(a)) ?? 0;

        const secondTime =
          getTimeMinutes(getMeetingStartTime(b)) ?? 0;

        return firstTime - secondTime;
      });
  };

  const upcomingMeetings = getUpcomingMeetings();

  // Banner shows the next meeting that has not started yet.
  const currentDate = getLocalDate();
  const bannerNow = new Date();
  const bannerCurrentMinutes = bannerNow.getHours() * 60 + bannerNow.getMinutes();
  const nextMeeting = upcomingMeetings.find((meeting) => {
    if (!["approved", "fixed", "confirmed"].includes(normalize(meeting.status))) return false;
    if (meeting.normalizedDate > currentDate) return true;
    if (meeting.normalizedDate !== currentDate) return false;
    const start = getTimeMinutes(getMeetingStartTime(meeting));
    return start !== null && start > bannerCurrentMinutes;
  }) || null;

  // =====================================
  // FORMAT MEETING DATE
  // =====================================

  const formatMeetingDate = (meeting) => {
    const dateKey = getMeetingDate(meeting);

    if (!dateKey) return "Date not available";

    const [year, month, day] = dateKey.split("-");

    return new Date(
      `${year}-${month}-${day}T00:00:00`
    ).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  };

  // =====================================
  // MEETING DETAILS POPUP
  // =====================================

  const renderMeetingDetails = (meeting) => {
    if (!meeting) return null;
    const title = meeting.title || "Meeting";
    const details = [
      ["Project/ Team Name", getTeamName(meeting)],
      ["Meeting Title", title],
      ["Date", formatMeetingDate(meeting)],
      ["Start Time", formatTime(getMeetingStartTime(meeting)) || "Not available"],
      ["End Time", formatTime(getMeetingEndTime(meeting)) || "Not available"],
      ["Venue", meeting.venue || meeting.location || "Not available"],
      ["Approval Status", getHodStatusLabel(meeting)],
    ];
    return (
      <div className="hod-details-overlay" onClick={() => setSelectedMeeting(null)}>
        <div className="hod-inline-details" role="dialog" aria-modal="true" aria-label="Meeting Details" onClick={event => event.stopPropagation()}>
          <div className="hod-details-heading">
            <div><h3>Meeting Details</h3><p>{title}</p></div>
            <button type="button" className="hod-form-close" aria-label="Close meeting details" onClick={() => setSelectedMeeting(null)}><X size={19} /></button>
          </div>
          <div className="hod-details-grid">
            {details.map(([label, value]) => (
              <div className="hod-detail-item" key={label}><span>{label}</span><strong>{value || "Not available"}</strong></div>
            ))}
          </div>
          <div className="hod-details-footer">
            <button type="button" onClick={() => setSelectedMeeting(null)}>Close Details</button>
          </div>
        </div>
      </div>
    );
  };

  // =====================================
  // PROJECT DETAILS POPUP
  // =====================================

  const renderProjectDetails = (project) => {
    const formatProjectDate = (value) => {
      if (!value) return "Not available";
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleDateString();
    };
    const projectPhases = (project.phases || []).filter((phase) => !phase.is_placeholder);

    return (
      <div
        className="project-modal-overlay"
        onClick={() => setSelectedProject(null)}
      >
        <div
          className="project-details-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="selected-project-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="project-modal-header">
            <div>
              <h2 id="selected-project-title">{project.name || project.project_name || "Project Details"}</h2>
              <p>Project information</p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedProject(null)}
              className="project-modal-close"
              aria-label="Close project details"
            >
              <X />
            </button>
          </div>

          <div className="project-modal-body">
            <div className="project-detail-item">
              <label>Project ID</label>
              <p>{project.project_id || "Not available"}</p>
            </div>
            <div className="project-detail-item">
              <label>Status</label>
              <p>{project.status || "Not available"}</p>
            </div>
            <div className="project-detail-item project-detail-item-wide">
              <label>Description</label>
              <p>{project.description || "No description available"}</p>
            </div>
            <div className="project-detail-item">
              <label>Start Date</label>
              <p>{formatProjectDate(project.start_date)}</p>
            </div>
            <div className="project-detail-item">
              <label>Deadline</label>
              <p>{formatProjectDate(project.deadline)}</p>
            </div>
            <div className="project-detail-item">
              <label>Project Lead</label>
              <p>{project.projectLead?.name || "Not assigned"}</p>
            </div>
            <div className="project-detail-item">
              <label>Project Lead Email</label>
              <p>{project.projectLead?.email || "Not available"}</p>
            </div>
            <div className="project-detail-item">
              <label>Created On</label>
              <p>{formatProjectDate(project.created_at)}</p>
            </div>
            <div className="project-detail-item project-detail-item-wide">
              <label className="hod-project-team-heading">Project Team <button type="button" className="hod-team-toggle" aria-expanded={projectTeamOpen} onClick={() => setProjectTeamOpen((open) => !open)}>{projectTeamOpen ? "Hide team" : "Show team"}</button></label>
              {projectTeamOpen && (project.members || []).length ? <div className="hod-project-team-list">{[...(project.members || [])].sort((a,b) => ({TECH_LEAD:0,TEAM_LEAD:1,TEAM_MEMBER:2}[a.role] ?? 3)-({TECH_LEAD:0,TEAM_LEAD:1,TEAM_MEMBER:2}[b.role] ?? 3)).map((member,index) => <div className="hod-project-team-row" key={member.user_id || member.userId || index}><strong>{member.name || "Unnamed member"}</strong><span>{String(member.role || "UNASSIGNED").replaceAll("_"," ")}</span>{member.email && <small>{member.email}</small>}</div>)}</div> : projectTeamOpen ? <p>No project team members assigned.</p> : null}
            </div>
            <div className="project-detail-item project-detail-item-wide">
              <label>Project Phases</label>
              {projectPhases.length > 0 ? (
                <div className="hod-project-phase-list">
                  {projectPhases.map((phase,index) => <div className="hod-project-phase-row" key={phase.phaseId || phase.phase_id || index}><strong>{phase.phaseName || phase.phase_name || `Phase ${index + 1}`}</strong><span>{phase.status || (phase.is_completed ? "COMPLETED" : "NOT STARTED")}</span>{(phase.objective || phase.deadline) && <small>{phase.objective || ""}{phase.objective && phase.deadline ? " · " : ""}{phase.deadline ? `Due ${formatProjectDate(phase.deadline)}` : ""}</small>}</div>)}
                </div>
              ) : <p>No phases have been created.</p>}
            </div>
          </div>

          <button
            type="button"
            className="project-modal-done"
            onClick={() => setSelectedProject(null)}
          >
            Close Details
          </button>
        </div>
      </div>
    );
  };

  // =====================================
  // PAGE RENDERING
  // =====================================

  const renderPage = () => {
    if (activePage === "Notifications") {
      return <HODNotifications {...hodNotifications} onOpen={(item) => {
        if (!item.readAt) hodNotifications.markRead(item.notificationId);
        if (item.type === "MEETING") openMeetingsPage(false, "pending");
        else {
          setNotificationProjectId(item.projectId || null);
          setActivePage("Projects");
        }
      }} />;
    }
    if (activePage === "Create Project Lead") {
      return <CreateProjectLead />;
    }

    if (activePage === "Profile") {
      return <HODProfile />;
    }

    if (activePage === "Projects") {
      return <HODProjects initialProjectId={notificationProjectId} onInitialProjectOpened={() => setNotificationProjectId(null)} />;
    }

    if (activePage === "Meetings") {
      return (
        <HODMeetings
          key={`${openCreateMeeting ? "create-meeting" : "meetings-list"}-${meetingInitialSection}`}
          initialShowForm={openCreateMeeting}
          initialSection={meetingInitialSection}
        />
      );
    }

    if (activePage === "Dashboard") {
      return (
        <>
          {/* HEADER */}

          <header className="hod-header">
            <div>
              <h1>WELCOME TO NEXUS ERP</h1>
              <p>
                Manage your department's projects and meetings efficiently
              </p>
            </div>

            <div className="hod-header-actions">
              <button
                type="button"
                className="hod-theme-toggle"
                aria-label={`Current theme: ${hodTheme === "lumen" ? "Midnight" : "Ice Silver"}. Switch theme`}
                title={`Switch to ${hodTheme === "lumen" ? "Ice Silver" : "Midnight"}`}
                onClick={() => setHodTheme((current) => current === "lumen" ? "marigold" : "lumen")}
              >
                <span aria-hidden="true">{hodTheme === "lumen" ? "◐" : "◑"}</span>
                {hodTheme === "lumen" ? "Midnight" : "Ice Silver"}
              </button>
              <button
                type="button"
                className="hod-theme-toggle hod-music-toggle"
                aria-label={musicOn ? "Turn background music off" : "Turn background music on"}
                title={musicOn ? "Turn background music off" : "Turn background music on"}
                aria-pressed={musicOn}
                onClick={toggleAmbientMusic}
              >
                {musicOn ? <Music2 size={18} /> : <VolumeX size={18} />}
                Music {musicOn ? "On" : "Off"}
              </button>
              <button
                className="notification-button"
                onClick={() => setActivePage("Notifications")}
              >
                <Bell />
                {hodNotifications.unreadCount > 0 && <span className="notification-count">{hodNotifications.unreadCount > 99 ? "99+" : hodNotifications.unreadCount}</span>}
              </button>

              <button
                className="hod-avatar"
                onClick={() => setActivePage("Profile")}
                title="View Profile"
              >
                {profileImage ? (
                  <img src={profileImage} alt="HOD Profile" />
                ) : (
                  "HOD"
                )}
              </button>
            </div>
          </header>

          {/* NEXT MEETING BANNER */}

          <section
            className="next-meeting-banner"
            onClick={() => {
              if (nextMeeting) {
                setSelectedMeeting(nextMeeting);
              } else {
                openMeetingsPage(false);
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <div className="banner-icon">
              <BellRing />
            </div>

            <div className="banner-divider"></div>

            <div className="banner-content">
              <h3>Next Meeting</h3>

              <div className="banner-meeting-row">
                <h2>
                  {nextMeeting
                    ? `${getTeamName(nextMeeting)} - ${
                        nextMeeting.title || "Meeting"
                      }`
                    : "No meetings scheduled"}
                </h2>

                {nextMeeting && (
                  <span className="banner-date">
                    {formatMeetingDate(nextMeeting)} •{" "}
                    {formatTime(getMeetingStartTime(nextMeeting))}
                  </span>
                )}
              </div>

            </div>

            <div className="banner-action-group">
            <div className="banner-orbit-scene">
            <div
              className={`banner-astronaut${astronautWaving ? " is-waving" : ""}`}
              role="img"
              aria-label={astronautWaving ? "Astronaut waving" : "Relaxed astronaut floating"}
              onPointerMove={(event) => {
                setAstronautWaving(true);
                const box = event.currentTarget.getBoundingClientRect();
                const tilt = ((event.clientX - box.left) / box.width - 0.5) * 10;
                event.currentTarget.style.setProperty("--astronaut-tilt", `${tilt}deg`);
              }}
              onPointerLeave={(event) => {
                setAstronautWaving(false);
                event.currentTarget.style.setProperty("--astronaut-tilt", "0deg");
              }}
            >
              <img src="/nexus/asset/hod-relaxed-astronaut.png" alt="" />
              <img src="/nexus/asset/hod-waving-astronaut.png" alt="" />
            </div>
            </div>
            <button
              className="banner-button"
              onClick={(e) => {
                e.stopPropagation();

                if (nextMeeting) {
                  setSelectedMeeting(nextMeeting);
                } else {
                  openMeetingsPage(false);
                }
              }}
            >
              View Details <ArrowRight size={20} />
            </button>
            </div>
          </section>

          {/* QUICK ACTIONS */}

          <section className="quick-actions">
            <button
              className="quick-action-card"
              onClick={() => openMeetingsPage(false)}
            >
              <div className="quick-icon blue-icon">
                <CalendarDays />
              </div>

              <div>
                <h3>Today's Meetings</h3>
                <p>View your scheduled meetings</p>
              </div>

              <ArrowRight className="quick-arrow" />
            </button>

            <button
              className="quick-action-card"
              onClick={() => openMeetingsPage(true)}
            >
              <div className="quick-icon purple-icon">
                <Plus />
              </div>

              <div>
                <h3>Create Meeting</h3>
                <p>Schedule a new meeting</p>
              </div>

              <ArrowRight className="quick-arrow" />
            </button>
          </section>



          {/* TODAY'S DYNAMIC MEETING SLOTS */}

          <section className="slots-section">
            <div className="section-heading">
              <Clock />
              <h3>Today's Meeting Slots</h3>
            </div>

            <div className="time-slots">
              {timeBlocks.length === 0 ? (
                <p>No time slots available.</p>
              ) : (
                timeBlocks.map((block, index) => {
                  const booked = block.type === "booked";

                  return (
                    <div
                      className={`time-slot ${
                        booked ? "booked" : "available"
                      }`}
                      key={`${block.start}-${block.end}-${index}`}
                      title={booked ? block.title : "Available time"}
                    >
                      <strong>
                        {formatMinutes(block.start)} -{" "}
                        {formatMinutes(block.end)}
                      </strong>

                      <span>
                        {booked ? "Booked" : "Available"}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* DASHBOARD BOTTOM */}

          <section className="dashboard-bottom">

            {/* UPCOMING MEETINGS */}

            <div className="dashboard-card upcoming-card">
              <div className="section-heading card-heading">
                <CalendarDays />
                <h3>Upcoming Meetings</h3>

                <button
                  onClick={() =>
                    openMeetingsPage(false, "upcoming")
                  }
                >
                  View All <ArrowRight size={16} />
                </button>
              </div>

              <div className="table-wrapper">
                <table className="dashboard-meetings-table upcoming-meetings-table">
                  <thead>
                    <tr>
                      <th>Sl. No.</th>
                      <th>Project Name</th>
                      <th>Meeting Date &amp; Time</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {upcomingMeetings.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="no-meetings">
                          No upcoming meetings found.
                        </td>
                      </tr>
                    ) : (
                      upcomingMeetings.map((meeting, index) => {
                        const status = getHodStatusLabel(meeting);
                        const canReview = isAwaitingHodDecision(meeting);

                        return (
                          <tr key={getMeetingId(meeting) || index}>
                            <td>{index + 1}</td>

                            <td className="meeting-project-name">
                              {getTeamName(meeting)}
                            </td>

                            <td>
                              {formatMeetingDate(meeting)}
                              {" • "}
                              {formatTime(getMeetingStartTime(meeting)) ||
                                "Time not set"}
                              {" - "}
                              {formatTime(getMeetingEndTime(meeting)) || "Time not set"}
                            </td>

                            <td>
                              <span
                                className={`dashboard-status ${normalize(
                                  status
                                )}`}
                              >
                                {status}
                              </span>
                            </td>

                            <td>
                              <div className="meeting-action-buttons">
                                {canReview ? <>
                                <button
                                  className="approve-button"
                                  onClick={() =>
                                    updateMeetingStatus(
                                      getMeetingId(meeting),
                                      "Approved"
                                    )
                                  }
                                >
                                  Approve
                                </button>

                                <button
                                  className="reject-button"
                                  onClick={() =>
                                    updateMeetingStatus(
                                      getMeetingId(meeting),
                                      "Rejected"
                                    )
                                  }
                                >
                                  Reject
                                </button>
                                </> : <span className={`dashboard-status ${normalize(status)}`}>
                                  {status}
                                </span>}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* PROJECTS */}

            <div className="dashboard-card projects-card">
              <div className="section-heading card-heading">
                <Folder />
                <h3>Projects</h3>

                <button onClick={() => setActivePage("Projects")}>
                  View All <ArrowRight size={16} />
                </button>
              </div>

              {projectsLoading ? (
                <p>Loading projects...</p>
              ) : projects.length === 0 ? (
                <p>No projects found.</p>
              ) : (
                projects.map((project) => (
                  <div
                    className="project-item"
                    key={project.project_id || project.name}
                  >
                    <div className="project-icon">
                      {project.icon}
                    </div>

                    <div className="project-info">
                      <h4>{project.name}</h4>

                      <p
                        className={
                          project.status === "At Risk"
                            ? "risk"
                            : "on-track"
                        }
                      >
                        ● Status: {project.status}
                      </p>

                      <div className="project-phases">
                        {project.phases.map((phase, index) => (
                          <span
                            key={phase.phase_id || index}
                            className={`phase-block ${
                              phase.is_completed || String(phase.status).toUpperCase() === "COMPLETED"
                                ? "completed"
                                : phase.is_current || ["IN_PROGRESS", "APPROVED"].includes(String(phase.status).toUpperCase())
                                  ? "current"
                                  : "pending"
                            }`}
                            title={`${phase.phaseName || phase.phase_name || `Phase ${index + 1}`} • ${phase.status || (phase.is_completed ? "Completed" : "Not started")}`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      className="view-details-button"
                      onClick={() => setSelectedProject(project)}
                    >
                      View Details
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      );
    }

    return (
      <div className="placeholder-page">
        <h2>{activePage}</h2>
        <p>
          The {activePage} page will be developed in the next step.
        </p>

        <button onClick={() => setActivePage("Dashboard")}>
          Back to Dashboard
        </button>
      </div>
    );
  };

  // =====================================
  // MAIN RETURN
  // =====================================

  return (
    <div className="hod-layout" data-hod-theme={hodTheme}>
      <audio ref={ambientRef} src="/nexus/asset/ambient.mp3" loop preload="auto"
        onPlay={() => setMusicOn(true)} onPause={() => setMusicOn(false)} />

      {/* SIDEBAR NAVIGATION */}
      <nav className="hod-sidebar" aria-label="HOD dashboard navigation">
        <div className="sidebar-brand">
          <img className="svce-logo" src={nexusLogo} alt="Nexus ERP" />
          <div><h2>NEXUS ERP</h2><p>HOD Portal</p></div>
        </div>
        <div className="sidebar-navigation">
          {navigation.map((item) => (
            <button
              key={item.name}
              className={`sidebar-link ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => {
                if (item.name === "Meetings") {
                  openMeetingsPage(false, "today");
                } else {
                  setActivePage(item.name);
                }
              }}
            >
              {item.icon}
              <span>{item.name}</span>
            </button>
          ))}
        </div>
        <button
          className="sidebar-link"
          onClick={() => {
            logoutDialogRef.current?.showModal();
          }}
        >
          <LogOut />
          <span>Logout</span>
        </button>
      </nav>
      <dialog ref={logoutDialogRef} className="hod-logout-dialog" aria-labelledby="hod-logout-title">
        <h2 id="hod-logout-title">Confirm logout</h2>
        <p>Are you sure you want to log out?</p>
        <div className="hod-logout-actions">
          <button type="button" onClick={() => logoutDialogRef.current?.close()}>Cancel</button>
          <button type="button" className="hod-logout-confirm" onClick={() => {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");
            window.location.href = "/";
          }}>Log out</button>
        </div>
      </dialog>

      {/* MAIN CONTENT */}

      <main className="hod-main">
        {renderPage()}
      </main>

      {/* MEETING DETAILS POPUP */}

      {selectedMeeting && renderMeetingDetails(selectedMeeting)}

      {/* PROJECT DETAILS POPUP */}

      {selectedProject && renderProjectDetails(selectedProject)}

    </div>
  );
}

export default HODDashboard;
