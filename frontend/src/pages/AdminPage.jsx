import React, { useState } from "react";
import "./AdminPage.css";

const emptyDetails = { name: "", email: "", department: "", designation: "Head of Department" };

export default function AdminPage({ departments = [], onDetailsReady, onBack }) {
  const [details, setDetails] = useState(emptyDetails);
  const [message, setMessage] = useState("");

  function updateField(event) {
    setDetails({ ...details, [event.target.name]: event.target.value });
    setMessage("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    // UI integration point. The parent can receive the completed form details.
    if (onDetailsReady) onDetailsReady({ ...details });
    setMessage("HOD details are ready.");
  }

  return (
    <div className="campus-admin">
      <header className="campus-admin-header">
        <div><strong>Campus ERP</strong><span>Project Management Portal</span></div>
        {onBack && <button type="button" className="admin-back" onClick={onBack}>Back</button>}
      </header>
      <main className="campus-admin-main">
        <div className="admin-eyebrow">Administration</div>
        <h1>Manage HODs</h1>
        <p>Prepare Head of Department details for your campus.</p>
        <div className="admin-grid">
          <section className="admin-panel">
            <h2>Create HOD</h2>
            <p>Enter the department head's profile details.</p>
            <form onSubmit={handleSubmit}>
              <div className="admin-fields">
                <label>Full name<input required name="name" value={details.name} onChange={updateField} placeholder="Enter full name" /></label>
                <label>Email address<input required type="email" name="email" value={details.email} onChange={updateField} placeholder="name@college.edu" /></label>
                <label>Department<select required name="department" value={details.department} onChange={updateField}>
                  <option value="">Select department</option>
                  {departments.map((department) => <option key={department} value={department}>{department}</option>)}
                </select></label>
                <label>Designation<input name="designation" value={details.designation} onChange={updateField} /></label>
              </div>
              <button className="admin-primary" type="submit">Prepare HOD details</button>
              <p role="status">{message}</p>
            </form>
          </section>
          <aside className="admin-panel"><h2>Department HOD</h2><p>Each department can have one HOD.</p></aside>
        </div>
      </main>
    </div>
  );
}
