import "./profile.css";

export default function Profile() {
  return (
    <div className="profile-page">
      <h1>My Profile</h1>
      <p>Manage your employee information.</p>

      <div className="profile-card">
        <div className="profile-avatar">TM</div>

        <h2>Team Member</h2>
        <p>Employee Profile</p>

        <div className="profile-details">
          <p><strong>Employee ID:</strong> —</p>
          <p><strong>Email:</strong> —</p>
          <p><strong>Department:</strong> —</p>
          <p><strong>Designation:</strong> Team Member</p>
          <p><strong>Phone:</strong> —</p>
        </div>
      </div>
    </div>
  );
}