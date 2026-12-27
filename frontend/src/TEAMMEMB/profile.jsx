
import { useState } from "react";
import "./profile.css";
import profileBanner from "../assets/astronaut-navy-banner.png";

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
  { label: "Phone", name: "phone" },
];

export default function Profile() {
  const [profile, setProfile] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("teamMemberProfile") || "{}"
      );

      return {
        ...defaultProfile,
        ...saved,
        designation: "Team Member",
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
      designation: "Team Member",
    });
  };

  const handleSave = () => {
    const updatedProfile = {
      ...editedProfile,
      designation: "Team Member",
    };

    setProfile(updatedProfile);
    setEditedProfile(updatedProfile);

    localStorage.setItem(
      "teamMemberProfile",
      JSON.stringify(updatedProfile)
    );

    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedProfile(profile);
    setIsEditing(false);
  };

  return (
    <div className="profile-page">
      <h1>My Profile</h1>
      <p className="profile-subtitle">
        Manage your employee information.
      </p>

      <div className="profile-content">

        {/* EXISTING PROFILE CARD */}
        <div className="profile-card">
          <div className="profile-avatar">
            <img
              src="https://i.pravatar.cc/150?img=47"
              alt="Profile"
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

            <p>
              <strong>Designation:</strong> Team Member
            </p>
          </div>

          <div className="profile-actions">
            {isEditing ? (
              <>
                <button onClick={handleSave}>
                  Save Changes
                </button>
                <button onClick={handleCancel}>
                  Cancel
                </button>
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

        {/* ASTRONAUT IMAGE BESIDE PROFILE */}
        <div className="profile-banner">
          <img
            src={profileBanner}
            alt="Astronaut working on laptop in navy space"
          />
        </div>

      </div>
    </div>
  );
}
