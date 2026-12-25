import { useCallback, useState, useEffect } from "react";
import { API_URL } from "../../api.js";
import {
  UserPlus,
  Search,
  Mail,
  Building2,
  FolderKanban,
  Plus,
  UserRound,
  Eye,
  EyeOff,
} from "lucide-react";

function CreateProjectLead() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    name: "",
    email: "",
    department: "",
    temporaryPassword: "",
  });

  const [search, setSearch] = useState("");
  const [selectedLead, setSelectedLead] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [currentAssignment, setCurrentAssignment] = useState(null);
  const [message, setMessage] = useState("");
  const [resetLeadId, setResetLeadId] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);


  // READ API RESPONSE
  const readApiResponse = async (response) => {
    const text = await response.text();

    try {
      return JSON.parse(text);
    } catch {
      throw new Error(
        `Server returned HTML instead of JSON. HTTP Status: ${response.status}. Check the backend API route.`
      );
    }
  };

  // FETCH PROJECT LEAD ACCOUNTS
  const fetchProjectLeads = useCallback(async () => {
    try {
      const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/hod/project-leads`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch Project Leads");
      }

      setLeads(
        (data.leads || []).map((lead) => ({
          id: lead.user_id,
          name: lead.name,
          email: lead.email,
          department: lead.dept_name || "Not specified",
          usn: lead.usn,
        }))
      );
    } catch (error) {
      console.error("Fetch Project Leads Error:", error);
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchRegisteredStudents = async () => {
    try {
      const token = localStorage.getItem("token") || sessionStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/hod/registered-students`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readApiResponse(response);
      if (!response.ok) throw new Error(data.message || "Failed to fetch registered users.");
      setStudents((data.students || []).map((student) => ({
        id: student.user_id,
        name: student.name,
        email: student.email,
        department: student.dept_name || "Not specified",
        usn: student.usn,
      })));
    } catch (error) {
      console.error("Fetch Registered Students Error:", error);
      setMessage(error.message);
    }
  };

  // FETCH CURRENT DEPARTMENT ASSIGNMENT
  const fetchCurrentAssignment = async () => {
    try {
      const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/hod/department-assignment`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch assignment");
      }

      setCurrentAssignment(data.assignment || null);
    } catch (error) {
      console.error("Fetch Assignment Error:", error);
      setMessage(error.message);
    }
  };
  // LOAD DATA WHEN PAGE OPENS
  useEffect(() => {
  fetchProjectLeads();
  fetchRegisteredStudents();
  fetchCurrentAssignment();
}, []);

  // CREATE PERMANENT PROJECT LEAD MODULE ACCOUNT
  const handleCreateLead = async (e) => {
    e.preventDefault();

    try {
      const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/hod/create-project-lead`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            department: form.department,
            temporaryPassword: form.temporaryPassword,
          }),
        }
      );

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Failed to create Project Lead");
      }

      setForm({
        name: "",
        email: "",
        department: "",
        temporaryPassword: "",
      });
      setShowCreatePassword(false);

      if (data.projectLead) {
        const createdLead = {
          id: data.projectLead.user_id,
          name: data.projectLead.name,
          email: data.projectLead.email,
          department: data.projectLead.dept_name || "Not specified",
          usn: data.projectLead.usn,
        };
        setLeads((currentLeads) => [...currentLeads, createdLead]);
        setResetLeadId(String(createdLead.id));
      }

      setMessage(
        `Permanent Project Lead account created successfully! Temporary password: ${data.temporaryPassword}`
      );
    } catch (error) {
      console.error("Create Project Lead Error:", error);
      setMessage(error.message);
    }
  };

  const handleResetLeadPassword = async (e) => {
    e.preventDefault();
    setMessage("");
    try {
      const token = localStorage.getItem("token") || sessionStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/hod/project-lead/reset-password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ userId: resetLeadId, temporaryPassword: resetPassword }),
      });
      const data = await readApiResponse(response);
      if (!response.ok) throw new Error(data.message || "Failed to reset Project Lead password.");
      setResetPassword("");
      setShowResetPassword(false);
      setResetPasswordOpen(false);
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message || "Failed to reset Project Lead password.");
    }
  };

  // ASSIGN OR CHANGE DEPARTMENT PROJECT LEAD
  const handleAssignLead = async () => {
    if (!selectedLead || !studentEmail.trim() || !studentPassword) {
      setMessage(
        "Select a Project Lead account and enter its registered email and password."
      );
      return;
    }

    try {
      const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/hod/department-assignment`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            studentId: selectedLead,
            email: studentEmail.trim(),
            password: studentPassword,
          }),
        }
      );

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Failed to assign Project Lead");
      }

      setMessage(data.message);
      setSelectedLead("");
      setStudentEmail("");
      setStudentPassword("");

      await fetchCurrentAssignment();
    } catch (error) {
      console.error("Assign Project Lead Error:", error);
      setMessage(error.message);
    }
  };

  // REMOVE DEPARTMENT PROJECT LEAD
  const handleRemoveAssignment = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to remove the current Project Lead assignment?"
    );

    if (!confirmed) return;

    try {
      const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/hod/department-assignment`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Failed to remove assignment");
      }

      setCurrentAssignment(null);
      setMessage(data.message);
    } catch (error) {
      console.error("Remove Project Lead Error:", error);
      setMessage(error.message);
    }
  };

  // SEARCH PROJECT LEAD ACCOUNTS
  const filteredLeads = leads.filter(
    (lead) =>
      lead.name.toLowerCase().includes(search.toLowerCase()) ||
      lead.email.toLowerCase().includes(search.toLowerCase()) ||
      lead.department.toLowerCase().includes(search.toLowerCase())
  );
  const permanentLeads = leads.filter((lead) => !lead.usn);

  return (
    <div className="project-lead-page">

      {/* PAGE HEADER */}
      <div className="pl-page-header">
        <div>
          <h1>Create Project Lead</h1>
          <p>Create and manage the permanent Project Lead account.</p>
        </div>

        <div className="pl-header-badge">
          <UserPlus size={18} />
          HOD Control Panel
        </div>
      </div>

      {/* NOTIFICATION */}
      {message && (
        <div className="pl-message">
          {message}
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      <div className="pl-main-card">
        <div className="pl-section-title">
          <div className="pl-title-icon purple"><UserRound size={22} /></div>
          <div>
            <h2>Permanent Project Lead Account</h2>
            <p>Account created for the Project Lead module.</p>
          </div>
        </div>
        {loading ? (
          <p>Loading account details…</p>
        ) : permanentLeads.length ? (
          permanentLeads.map((lead) => (
            <div className="pl-permanent-lead-details" key={lead.id}>
              <div><span>Name</span><strong>{lead.name}</strong></div>
              <div><span>Email</span><strong>{lead.email}</strong></div>
              <div><span>Department</span><strong>{lead.department}</strong></div>
            </div>
          ))
        ) : (
          <p>No permanent Project Lead account was found.</p>
        )}
      </div>

      {/* CREATE PERMANENT ACCOUNT */}
      <div className="pl-main-card">
        <div className="pl-section-title">
          <span className="pl-title-icon">
            <UserPlus size={22} />
          </span>
          <div>
            <h2>Create New Permanent Project Lead Account</h2>
            <p>Create the account and manage its password.</p>
          </div>
        </div>
        <form onSubmit={handleCreateLead}>

          <div className="pl-form-grid">

            <div className="pl-form-group">
              <label>Full Name</label>
              <input
                type="text"
                placeholder="Enter full name"
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
                }
                required
              />
            </div>

            <div className="pl-form-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="Enter college email"
                value={form.email}
                onChange={(e) =>
                  setForm({ ...form, email: e.target.value })
                }
                required
              />
            </div>

            <div className="pl-form-group">
              <label htmlFor="project-lead-temporary-password">Temporary Password</label>
              <div className="pl-password-input">
                <input
                  id="project-lead-temporary-password"
                  type={showCreatePassword ? "text" : "password"}
                  placeholder="Set a temporary password (at least 8 characters)"
                  value={form.temporaryPassword}
                  onChange={(e) => setForm({ ...form, temporaryPassword: e.target.value })}
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="pl-password-toggle"
                  onClick={() => setShowCreatePassword((visible) => !visible)}
                  aria-label={showCreatePassword ? "Hide temporary password" : "Show temporary password"}
                  aria-pressed={showCreatePassword}
                >
                  {showCreatePassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <div className="pl-form-group">              <label>Department</label>
              <select
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
                required
              >
                <option value="">Select Department</option>
                <option value="Computer Science">Computer Science</option>
                <option value="Information Science">Information Science</option>
                <option value="Electronics and Communication">
                  Electronics and Communication
                </option>
                <option value="Mechanical Engineering">
                  Mechanical Engineering
                </option>
                <option value="Civil Engineering">Civil Engineering</option>
                <option value="Electrical and Electronics">
                  Electrical and Electronics
                </option>
              </select>
            </div>

          </div>

          <div className="pl-create-actions">
            <button type="submit" className="pl-create-button">
              <Plus size={18} />
              Create Project Lead
            </button>
            <button
              type="button"
              className="pl-reset-toggle"
              onClick={() => setResetPasswordOpen((open) => !open)}
              aria-expanded={resetPasswordOpen}
              aria-controls="reset-project-lead-panel"
              disabled={loading || permanentLeads.length === 0}
            >
              <UserRound size={17} />
              {resetPasswordOpen ? "Close Password Reset" : "Reset Project Lead Password"}
            </button>
          </div>

        </form>
        {resetPasswordOpen && (
        <div id="reset-project-lead-panel" className="pl-reset-inline">
          <h3>Reset Permanent Project Lead Password</h3>
          <p>Set a new temporary password for the existing account.</p>
          <form onSubmit={handleResetLeadPassword}>
          <div className="pl-form-grid">
            <div className="pl-form-group">
              <label htmlFor="reset-project-lead-account">Project Lead account</label>
              <select id="reset-project-lead-account" value={resetLeadId} onChange={(e) => setResetLeadId(e.target.value)} required>
                <option value="">Select existing Project Lead</option>
                {permanentLeads.map((lead) => <option key={lead.id} value={lead.id}>{lead.name} ({lead.email})</option>)}
              </select>
            </div>
            <div className="pl-form-group">
              <label htmlFor="reset-project-lead-password">New temporary password</label>
              <div className="pl-password-input">
                <input id="reset-project-lead-password" type={showResetPassword ? "text" : "password"} value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required />
                <button
                  type="button"
                  className="pl-password-toggle"
                  onClick={() => setShowResetPassword((visible) => !visible)}
                  aria-label={showResetPassword ? "Hide new temporary password" : "Show new temporary password"}
                  aria-pressed={showResetPassword}
                >
                  {showResetPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>
          </div>
          <button type="submit" className="pl-create-button" disabled={loading || permanentLeads.length === 0}>
            Reset Password
          </button>
          </form>
          <button type="button" className="pl-reset-cancel" onClick={() => setResetPasswordOpen(false)}>
            Cancel
          </button>
        </div>
        )}

        <hr className="pl-assignment-divider" />

        {/* CURRENT ASSIGNMENT */}
        <div className="pl-section-title pl-existing-heading">
          <div className="pl-title-icon">
            <FolderKanban size={22} />
          </div>

          <div>
            <h2>Current Assignment</h2>
            <p>Current department-wide Project Lead.</p>
          </div>
        </div>

        <div className="pl-project-list">

          {currentAssignment ? (

            <div className="pl-project-row">

              <div className="pl-project-icon">
                <UserRound size={22} />
              </div>

              <div className="pl-project-info">
                <h3>{currentAssignment.name}</h3>

                <p>
                  Project Lead: {currentAssignment.email}
                </p>

                <p>
                  Department: {currentAssignment.dept_name || "Not specified"}
                </p>
              </div>

              <span className="pl-assigned-status">
                Assigned
              </span>

              <button
                className="pl-remove-button"
                onClick={handleRemoveAssignment}
                title="Remove department assignment"
              >
                <Trash2 size={17} />
              </button>

            </div>

          ) : (

            <p className="pl-empty-message">
              No Project Lead is currently assigned to this department.
            </p>

          )}

        </div>

      </div>

    </div>
  );
}

export default CreateProjectLead;
