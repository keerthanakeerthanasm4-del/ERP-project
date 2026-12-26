
import { useState } from "react";
import "./profile.css";

const defaultProfile = {
  name: "Neha M.N.",
  employeeId: "1VE25CS106",
  email: "neha.mn@svce.edu.in",
  department: "Computer Science",
  designation: "Team Member",
  phone: "9876543345",
};

const fields = [
  { label: "Employee ID", name: "employeeId" },
  { label: "Email", name: "email" },
  { label: "Department", name: "department" },
  { label: "Designation", name: "designation" },
  { label: "Phone", name: "phone" },
];

const technologies = [
  { name: "PYTHON", value: "85%", width: "85%" },
  { name: "JAVA", value: "70%", width: "70%" },
  { name: "AI / ML", value: "92%", width: "92%" },
];

export default function Profile() {
  const [profile, setProfile] = useState(() => {
    try {
      return {
        ...defaultProfile,
        ...JSON.parse(localStorage.getItem("teamMemberProfile") || "{}"),
      };
    } catch {
      return defaultProfile;
    }
  });

  const [editedProfile, setEditedProfile] = useState(profile);
  const [isEditing, setIsEditing] = useState(false);

  const handleChange = (e) => {
    setEditedProfile({
      ...editedProfile,
      [e.target.name]: e.target.value,
    });
  };

  const handleSave = () => {
    setProfile(editedProfile);
    localStorage.setItem("teamMemberProfile", JSON.stringify(editedProfile));
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedProfile(profile);
    setIsEditing(false);
  };

  return (
    <div className="profile-page">
      <h1>My Profile</h1>
      <p className="profile-subtitle">Manage your employee information.</p>

      <div className="profile-content">
        <div className="profile-card">
          <div className="profile-avatar">
            <img src="https://i.pravatar.cc/150?img=47" alt="Profile" />
          </div>

          {isEditing ? (
            <input
              type="text"
              name="name"
              value={editedProfile.name}
              onChange={handleChange}
            />
          ) : (
            <h2>{profile.name}</h2>
          )}

          <p className="profile-role">Employee Profile</p>

          <div className="profile-details">
            {fields.map((field) => (
              <p key={field.name}>
                <strong>{field.label}:</strong>{" "}
                {isEditing ? (
                  <input
                    type="text"
                    name={field.name}
                    value={editedProfile[field.name]}
                    onChange={handleChange}
                  />
                ) : (
                  profile[field.name]
                )}
              </p>
            ))}
          </div>

          <div className="profile-actions">
            {isEditing ? (
              <>
                <button onClick={handleSave}>Save Changes</button>
                <button onClick={handleCancel}>Cancel</button>
              </>
            ) : (
              <button
                onClick={() => {
                  setEditedProfile(profile);
                  setIsEditing(true);
                }}
              >
                Edit Profile
              </button>
            )}
          </div>
        </div>

        <div className="cs-world">
          <div className="world-header">
            <div>
              <span className="world-label">DIGITAL UNIVERSE / 001</span>
              <h2>THE WORLD OF CS<span>.</span></h2>
              <p>Where logic meets imagination.</p>
            </div>
            <div className="system-status">
              <span className="status-light"></span>
              SYSTEM ONLINE
            </div>
          </div>

          <div className="processor-scene">
            <div className="scene-grid"></div>
            <div className="scene-glow"></div>

            <div className="circuit circuit-left"></div>
            <div className="circuit circuit-right"></div>

            <div className="orbit orbit-one"></div>
            <div className="orbit orbit-two"></div>
            <div className="orbit orbit-three"></div>

            <div className="orbit-icon orbit-python">PY</div>
            <div className="orbit-icon orbit-java">JV</div>
            <div className="orbit-icon orbit-ai">AI</div>
            <div className="orbit-icon orbit-code">{"</>"}</div>
            <div className="orbit-icon orbit-braces">{"{ }"}</div>

            <div className="chip-wrap">
              <div className="chip-pins"></div>
              <div className="processor">
                <div className="processor-inner">
                  <div className="chip-symbol">✳</div>
                  <div className="chip-title">CORE</div>
                  <div className="chip-subtitle">PROCESSOR</div>
                  <div className="chip-code">01010101</div>
                </div>
              </div>
              <div className="chip-base"></div>
            </div>

            <div className="scene-caption">
              <span>INTELLIGENCE</span>
              <span className="caption-line"></span>
              <span>INNOVATION</span>
            </div>

            <div className="scene-coordinates">CSE / 2026</div>
          </div>

          <div className="tech-section">
            <div className="tech-heading">
              <span>01 — TECHNOLOGY MATRIX</span>
              <span>SKILLS / SYSTEM</span>
            </div>

            <div className="tech-layout">
              <div className="tech-bars">
                {technologies.map((tech) => (
                  <div className="tech-row" key={tech.name}>
                    <div className="tech-info">
                      <span>{tech.name}</span>
                      <span>{tech.value}</span>
                    </div>
                    <div className="tech-track">
                      <div
                        className="tech-progress"
                        style={{ width: tech.width }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="tech-message">
                <span className="message-symbol">{"{ }"}</span>
                <h3>THINK.</h3>
                <h3>BUILD.</h3>
                <h3>INNOVATE.</h3>
                <p>Beyond the ordinary.</p>
              </div>
            </div>
          </div>

          <div className="world-footer">
            <span>01 / LOGIC</span>
            <span>02 / CODE</span>
            <span>03 / FUTURE</span>
            <span className="footer-mark">CSE × INNOVATION</span>
          </div>
        </div>
      </div>
    </div>
  );
}
