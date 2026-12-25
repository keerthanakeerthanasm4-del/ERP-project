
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

export default function Profile() {
  const [profile, setProfile] = useState(() => {
    try {
      return {
        ...defaultProfile,
        ...JSON.parse(
          localStorage.getItem("teamMemberProfile") || "{}"
        ),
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
    localStorage.setItem(
      "teamMemberProfile",
      JSON.stringify(editedProfile)
    );
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedProfile(profile);
    setIsEditing(false);
  };

  const fields = [
    { label: "Employee ID", name: "employeeId" },
    { label: "Email", name: "email" },
    { label: "Department", name: "department" },
    { label: "Designation", name: "designation" },
    { label: "Phone", name: "phone" },
  ];

  return (
    <div className="profile-page">
      <h1>My Profile</h1>
      <p>Manage your employee information.</p>

      <div className="profile-content">

        {/* EXISTING PROFILE CARD */}
        <div className="profile-card">

          <div className="profile-avatar">
            <img
              src="https://i.pravatar.cc/150?img=47"
              alt="Neha"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                borderRadius: "50%",
              }}
            />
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

          <p>Employee Profile</p>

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

          {/* EDIT BUTTON BELOW PHONE NUMBER */}
          <div className="profile-actions">
            {isEditing ? (
              <>
                <button type="button" onClick={handleSave}>
                  Save Changes
                </button>

                <button type="button" onClick={handleCancel}>
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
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

        {/* RIGHT SIDE ACCOUNT INFORMATION */}
        <div className="account-info-card">

          <h2>Account Information</h2>

          <div className="account-info-item">
            <span>Employee Status</span>
            <strong className="active-status">Active</strong>
          </div>

          <div className="account-info-item">
            <span>Member Since</span>
            <strong>2026</strong>
          </div>

          <div className="account-info-item">
            <span>Account Type</span>
            <strong>Team Member</strong>
          </div>

          <div className="account-info-item">
            <span>Department</span>
            <strong>{profile.department}</strong>
          </div>

          <div className="account-info-note">
            <span>🛡️</span>
            <p>
              Your employee profile information is available here.
            </p>
          </div>

        </div>

      </div>
      <div className="cute-robot animated-robot">🤖</div>
    </div>
  );
}

