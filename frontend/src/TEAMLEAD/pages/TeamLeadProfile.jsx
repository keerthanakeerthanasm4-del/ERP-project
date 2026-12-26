
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/TeamLeadProfile.css";

const initialProfile = {
  name: "Nithyashree B C",
  usn: "Enter USN",
  email: "your-email@example.com",
  phone: "",
  department: "Computer Science and Engineering",
  role: "Team Lead",
  project: "Not assigned yet",
  technicalLead: "Not assigned yet",
  teamMembers: "Not assigned yet",
};

const navigation = [
  { label: "Dashboard", icon: "▦", path: "/team-lead/dashboard" },
  { label: "Profile", icon: "♙", path: "/team-lead/profile" },
  { label: "Meetings", icon: "◷", path: "/team-lead/meetings" },
  { label: "Tasks", icon: "✓", path: "/team-lead/tasks" },
  { label: "Assigned Work", icon: "▣", path: "/team-lead/assigned-works" },
];

const themes = [
  {
    id: "midnight",
    name: "Midnight Lumen",
    description: "Warm dark theme",
    icon: "☾",
  },
  {
    id: "ice-silver",
    name: "Ice Silver",
    description: "Light silver theme",
    icon: "☼",
  },
];

export default function TeamLeadProfile() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem("teamLeadTheme");
    return saved === "ice-silver" ? "ice-silver" : "midnight";
  });

  const [profile, setProfile] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("teamlead-profile") || "{}"
      );

      const user = JSON.parse(
        localStorage.getItem("user") ||
        sessionStorage.getItem("user") ||
        "{}"
      );

      return {
        ...initialProfile,
        ...user,
        ...saved,
        name: saved.name || user.name || initialProfile.name,
        usn: saved.usn || user.usn || initialProfile.usn,
        email: saved.email || user.email || initialProfile.email,
        phone: saved.phone || user.ph_no || initialProfile.phone,
        department:
          saved.department ||
          user.dept_name ||
          initialProfile.department,
      };
    } catch {
      return { ...initialProfile };
    }
  });

  const [editingPersonal, setEditingPersonal] = useState(false);
  const [editingProject, setEditingProject] = useState(false);
  const [showThemes, setShowThemes] = useState(false);

  const [personalBackup, setPersonalBackup] = useState(profile);
  const [projectBackup, setProjectBackup] = useState(profile);

  const [profilePhoto, setProfilePhoto] = useState(
    () => localStorage.getItem("teamlead-profile-photo") || ""
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-tl-theme", theme);
    localStorage.setItem("teamLeadTheme", theme);
  }, [theme]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setProfile((prev) => ({ ...prev, [name]: value }));
  };

  // PROFILE PHOTO
  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image.");
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert("Please select an image smaller than 2 MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const imageData = reader.result;
        localStorage.setItem("teamlead-profile-photo", imageData);
        setProfilePhoto(imageData);
      } catch {
        alert("Unable to save this photo. Please choose a smaller image.");
      }
    };

    reader.onerror = () => {
      alert("Unable to read the selected image. Please try again.");
    };

    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleRemovePhoto = () => {
    if (!profilePhoto) return;

    if (!window.confirm("Are you sure you want to remove your profile photo?")) {
      return;
    }

    localStorage.removeItem("teamlead-profile-photo");
    setProfilePhoto("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // PERSONAL INFORMATION
  const startPersonalEdit = () => {
    setPersonalBackup({ ...profile });
    setEditingPersonal(true);
  };

  const savePersonal = () => {
    try {
      localStorage.setItem("teamlead-profile", JSON.stringify(profile));

      const user = JSON.parse(
        localStorage.getItem("user") ||
        sessionStorage.getItem("user") ||
        "{}"
      );

      const updatedUser = {
        ...user,
        name: profile.name,
        usn: profile.usn,
        email: profile.email,
        ph_no: profile.phone,
        dept_name: profile.department,
      };

      localStorage.setItem("user", JSON.stringify(updatedUser));

      if (sessionStorage.getItem("user")) {
        sessionStorage.setItem("user", JSON.stringify(updatedUser));
      }

      setEditingPersonal(false);
      alert("Personal information saved successfully.");
    } catch {
      alert("Unable to save profile information.");
    }
  };

  const cancelPersonal = () => {
    setProfile((prev) => ({
      ...prev,
      name: personalBackup.name,
      usn: personalBackup.usn,
      email: personalBackup.email,
      phone: personalBackup.phone,
      department: personalBackup.department,
      role: personalBackup.role,
    }));

    setEditingPersonal(false);
  };

  // PROJECT INFORMATION
  const startProjectEdit = () => {
    setProjectBackup({ ...profile });
    setEditingProject(true);
  };

  const saveProject = () => {
    try {
      localStorage.setItem("teamlead-profile", JSON.stringify(profile));
      setEditingProject(false);
      alert("Project information saved successfully.");
    } catch {
      alert("Unable to save project information.");
    }
  };

  const cancelProject = () => {
    setProfile((prev) => ({
      ...prev,
      project: projectBackup.project,
      technicalLead: projectBackup.technicalLead,
      teamMembers: projectBackup.teamMembers,
    }));

    setEditingProject(false);
  };

  // PROFILE COMPLETION
  const checklist = [
    {
      label: "Personal information added",
      complete: Boolean(profile.name && profile.usn && profile.phone),
    },
    {
      label: "Email address provided",
      complete: Boolean(
        profile.email && profile.email !== "your-email@example.com"
      ),
    },
    {
      label: "Department information added",
      complete: Boolean(
        profile.department && profile.department !== "Enter department"
      ),
    },
    {
      label: "Project details added",
      complete: Boolean(
        profile.project && profile.project !== "Not assigned yet"
      ),
    },
    {
      label: "Team members assigned",
      complete: Boolean(
        profile.teamMembers && profile.teamMembers !== "Not assigned yet"
      ),
    },
  ];

  const completedCount = checklist.filter((item) => item.complete).length;
  const completion = Math.round(
    (completedCount / checklist.length) * 100
  );

  const renderField = (label, name, editing) => (
    <div className="tlp-field" key={name}>
      <label htmlFor={`tlp-${name}`}>{label}</label>

      {editing ? (
        <input
          id={`tlp-${name}`}
          name={name}
          value={profile[name] || ""}
          onChange={handleChange}
          placeholder={`Enter ${label.toLowerCase()}`}
        />
      ) : (
        <div className="tlp-field-value">
          {profile[name] || "Not provided"}
        </div>
      )}
    </div>
  );

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    navigate("/login");
  };

  const currentTheme = themes.find((item) => item.id === theme);

  return (
    <div className="tlp-app">
      {/* SIDEBAR */}
      <aside className="tlp-sidebar">
        <div className="tlp-workspace">
          <span>✦</span>
          <div>
            <strong>Team Workspace</strong>
            <small>Team Lead Portal</small>
          </div>
        </div>

        <div className="tlp-side-label">MAIN MENU</div>

        <nav className="tlp-navigation">
          {navigation.map((item) => (
            <button
              key={item.label}
              type="button"
              className={item.label === "Profile" ? "active" : ""}
              onClick={() => navigate(item.path)}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <button type="button" className="tlp-logout" onClick={logout}>
          <span>⇥</span> Logout
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="tlp-main">
        {/* TOPBAR */}
        <header className="tlp-topbar">
          <div className="tlp-topbar-title">
            <div>
              <strong>Team Lead Workspace</strong>
              <small>Profile Management</small>
            </div>
          </div>

          <div className="tlp-top-actions">
            {/* THEME SELECTOR */}
            <div className="tlp-theme-wrapper">
              <button
                type="button"
                className="tlp-theme-button"
                onClick={() => setShowThemes((prev) => !prev)}
                aria-expanded={showThemes}
                aria-haspopup="true"
              >
                <span>{currentTheme?.icon}</span>
                {currentTheme?.name}
                <span>⌄</span>
              </button>

              {showThemes && (
                <div className="tlp-theme-menu">
                  <div className="tlp-theme-heading">APPEARANCE</div>

                  {themes.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={`tlp-theme-option ${
                        theme === item.id ? "selected" : ""
                      }`}
                      onClick={() => {
                        setTheme(item.id);
                        setShowThemes(false);
                      }}
                    >
                      <span className={`tlp-theme-preview ${item.id}`}>
                        <i />
                        <i />
                        <i />
                      </span>

                      <span className="tlp-theme-name">
                        <strong>{item.name}</strong>
                        <small>{item.description}</small>
                      </span>

                      {theme === item.id && <span>✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* USER */}
            <div className="tlp-top-user">
              <div className="tlp-small-avatar">
                {profilePhoto ? (
                  <img src={profilePhoto} alt="Profile" />
                ) : (
                  (profile.name || "T").charAt(0).toUpperCase()
                )}
              </div>

              <div>
                <strong>{profile.name}</strong>
                <small>Team Lead</small>
              </div>
            </div>
          </div>
        </header>

        <div className="tlp-content">
          {/* PAGE HEADING */}
          <section className="tlp-page-heading tlp-reveal">
            <div>
              <span className="tlp-eyebrow">TEAM LEAD WORKSPACE</span>

              <h1>
                Team Lead <span>Profile</span>
              </h1>

              <p>
                View and manage your personal and project information.
              </p>
            </div>

            <button
              type="button"
              className="tlp-primary-btn"
              onClick={() =>
                editingPersonal ? cancelPersonal() : startPersonalEdit()
              }
            >
              ✎ {editingPersonal ? "Cancel Editing" : "Edit Profile"}
            </button>
          </section>

          {/* PROFILE IDENTITY AND ANIMATED COVER */}
          <section className="tlp-identity-card tlp-reveal">
            <div className="tlp-cover">
              <div className="tlp-cover-grid" />

              {/* ANIMATED RIGHT-SIDE VISUAL */}
              <div className="tlp-cover-art" aria-hidden="true">
                <div className="tlp-art-glow" />

                <div className="tlp-art-orbit tlp-art-orbit-one" />
                <div className="tlp-art-orbit tlp-art-orbit-two" />
                <div className="tlp-art-orbit tlp-art-orbit-three" />

                <div className="tlp-art-core">
                  <div className="tlp-art-core-inner">
                    <span>✦</span>
                  </div>
                </div>

                <span className="tlp-art-star star-one">✦</span>
                <span className="tlp-art-star star-two">✧</span>
                <span className="tlp-art-star star-three">✦</span>
                <span className="tlp-art-star star-four">✧</span>

                <span className="tlp-art-dot dot-one" />
                <span className="tlp-art-dot dot-two" />
                <span className="tlp-art-dot dot-three" />
                <span className="tlp-art-dot dot-four" />
              </div>

              {/* ORIGINAL COVER DECORATION */}
              <span className="tlp-cover-star">✦</span>
              <span className="tlp-cover-orbit orbit-a" />
              <span className="tlp-cover-orbit orbit-b" />
            </div>

            <div className="tlp-identity-content">
              <div className="tlp-photo-wrapper">
                <div className="tlp-large-avatar">
                  {profilePhoto ? (
                    <img src={profilePhoto} alt="Team Lead" />
                  ) : (
                    (profile.name || "T").charAt(0).toUpperCase()
                  )}
                </div>

                {editingPersonal && (
                  <div className="tlp-photo-actions">
                    <button
                      type="button"
                      className="tlp-photo-edit"
                      onClick={() => fileInputRef.current?.click()}
                      title="Change profile photo"
                      aria-label="Change profile photo"
                    >
                      📷
                    </button>

                    {profilePhoto && (
                      <button
                        type="button"
                        className="tlp-photo-remove"
                        onClick={handleRemovePhoto}
                        title="Remove profile photo"
                        aria-label="Remove profile photo"
                      >
                        ✕
                      </button>
                    )}

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handlePhotoChange}
                    />
                  </div>
                )}
              </div>

              <div className="tlp-identity-details">
                <h2>{profile.name}</h2>
                <p>{profile.role}</p>

                <span className="tlp-active-status">
                  <i /> Active Account
                </span>
              </div>
            </div>
          </section>

          {/* PERSONAL INFORMATION */}
          <section className="tlp-panel tlp-personal-panel tlp-reveal">
            <div className="tlp-panel-heading">
              <div>
                <span className="tlp-section-label">YOUR DETAILS</span>
                <h2>Personal Information</h2>
                <p>Manage your account and contact information.</p>
              </div>

              <span className="tlp-heading-icon">♙</span>
            </div>

            <div className="tlp-fields-grid">
              {renderField("Full Name", "name", editingPersonal)}
              {renderField("USN", "usn", editingPersonal)}
              {renderField("Email Address", "email", editingPersonal)}
              {renderField("Phone Number", "phone", editingPersonal)}
              {renderField("Department", "department", editingPersonal)}
              {renderField("Role", "role", editingPersonal)}
            </div>

            {editingPersonal && (
              <div className="tlp-save-area">
                <button
                  type="button"
                  className="tlp-secondary-btn"
                  onClick={cancelPersonal}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="tlp-primary-btn"
                  onClick={savePersonal}
                >
                  ✓ Save Personal Information
                </button>
              </div>
            )}
          </section>

          {/* PROJECT INFORMATION AND CHECKLIST */}
          <section className="tlp-bottom-grid">
            <div className="tlp-panel tlp-project-panel tlp-reveal">
              <div className="tlp-panel-heading">
                <div>
                  <span className="tlp-section-label">YOUR WORKSPACE</span>
                  <h2>Project Information</h2>
                  <p>Your current project and team details.</p>
                </div>

                <button
                  type="button"
                  className="tlp-text-btn"
                  onClick={() =>
                    editingProject ? cancelProject() : startProjectEdit()
                  }
                >
                  {editingProject ? "Cancel" : "✎ Edit"}
                </button>
              </div>

              <div className="tlp-project-fields">
                {renderField("Assigned Project", "project", editingProject)}
                {renderField("Technical Lead", "technicalLead", editingProject)}
                {renderField("Team Members", "teamMembers", editingProject)}
              </div>

              {editingProject && (
                <div className="tlp-save-area">
                  <button
                    type="button"
                    className="tlp-secondary-btn"
                    onClick={cancelProject}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    className="tlp-primary-btn"
                    onClick={saveProject}
                  >
                    ✓ Save Project Details
                  </button>
                </div>
              )}
            </div>

            {/* PROFILE CHECKLIST */}
            <div className="tlp-panel tlp-checklist-panel tlp-reveal">
              <div className="tlp-checklist-heading">
                <div>
                  <span className="tlp-section-label">PROFILE STATUS</span>
                  <h2>Profile Checklist</h2>
                  <p>Complete your profile information.</p>
                </div>

                <strong>{completion}%</strong>
              </div>

              <div className="tlp-progress-track">
                <span style={{ width: `${completion}%` }} />
              </div>

              <div className="tlp-progress-caption">
                {completedCount} of {checklist.length} completed
              </div>

              <div className="tlp-checklist">
                {checklist.map((item) => (
                  <div className="tlp-check-item" key={item.label}>
                    <span className={item.complete ? "checked" : ""}>
                      {item.complete ? "✓" : ""}
                    </span>
                    {item.label}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* FOOTER */}
          <footer className="tlp-footer">
            <span>NEXUS ERP · Team Lead Workspace</span>
            <span>Designed for better team management ✦</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
