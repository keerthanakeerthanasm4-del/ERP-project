
import { useState } from "react";
import "./SubmissionHistory.css";

const dummySubmissions = [
  {
    id: 1,
    task: "Fire & Smoke Detection",
    project: "AI Based Safety System",
    date: "25 Nov 2026",
    file: "fire_smoke_detection_report.pdf",
    size: "2.4 MB",
    status: "Submitted",
    feedback: "Excellent work! Keep it up.",
    lead: "Project Lead",
  },
  {
    id: 2,
    task: "Student Management System",
    project: "College ERP Project",
    date: "20 Nov 2026",
    file: "student_management.docx",
    size: "1.8 MB",
    status: "Submitted",
    feedback: "Your submission is being reviewed.",
    lead: "Project Lead",
  },
  {
    id: 3,
    task: "Smart Attendance System",
    project: "Attendance Automation",
    date: "15 Nov 2026",
    file: "smart_attendance.zip",
    size: "5.2 MB",
    status: "Submitted",
    feedback: "Please improve the documentation and resubmit.",
    lead: "Project Lead",
  },
  {
    id: 4,
    task: "Library Management",
    project: "Library Automation",
    date: "10 Nov 2026",
    file: "library_report.pdf",
    size: "1.2 MB",
    status: "Submitted",
    feedback: "Good work. Submission accepted.",
    lead: "Project Lead",
  },
  {
    id: 5,
    task: "Online Examination System",
    project: "College ERP Project",
    date: "—",
    file: "Not uploaded",
    size: "—",
    status: "Pending",
    feedback: "You have not submitted this task yet.",
    lead: "Project Lead",
  },
];

export default function SubmissionHistory() {
  const [submissions, setSubmissions] = useState(() => {
    try {
      const saved = localStorage.getItem("teamMemberSubmissions");
      return saved ? JSON.parse(saved) : dummySubmissions;
    } catch {
      return dummySubmissions;
    }
  });

  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);

  const getStatusClass = (status) =>
    status === "Submitted" ? "submitted" : "pending";

  const handleSubmitWork = () => {
    if (!selectedFile || !selectedSubmission) {
      alert("Please select a file first.");
      return;
    }

    const updatedSubmissions = submissions.map((item) =>
      item.id === selectedSubmission.id
        ? {
            ...item,
            file: selectedFile.name,
            size: `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`,
            date: new Date().toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }),
            status: "Submitted",
            feedback: "Your submission is awaiting review.",
          }
        : item
    );

    setSubmissions(updatedSubmissions);

    localStorage.setItem(
      "teamMemberSubmissions",
      JSON.stringify(updatedSubmissions)
    );

    setSelectedSubmission(null);
    setSelectedFile(null);

    alert("Your work has been submitted successfully!");
  };

  const handleClose = () => {
    setSelectedSubmission(null);
    setSelectedFile(null);
  };

  return (
    <div className="submission-history-page">
      <h1>Submission History</h1>
      <p>Track your previous task submissions.</p>

      <div className="submission-card">
        <div className="submission-header">
          <h2>My Submissions</h2>
          <span>{submissions.length} Submissions</span>
        </div>

        <div className="submission-table-wrapper">
          <table className="submission-table">
            <thead>
              <tr>
                <th>Task Name</th>
                <th>Project</th>
                <th>Submission Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {submissions.map((item) => (
                <tr key={item.id}>
                  <td>{item.task}</td>
                  <td>{item.project}</td>
                  <td>{item.date}</td>
                  <td>
                    <span
                      className={`submission-status ${getStatusClass(item.status)}`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="submission-view-btn"
                      onClick={() => {
                        setSelectedSubmission(item);
                        setSelectedFile(null);
                      }}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Small CS animated design */}
      <div className="cyber-mini">
        <div className="cyber-visual">
          <div className="cyber-orbit orbit-one"></div>
          <div className="cyber-orbit orbit-two"></div>
          <div className="cyber-chip">
            <span>CS</span>
          </div>
          <span className="cyber-code code-one">&lt;/&gt;</span>
          <span className="cyber-code code-two">01</span>
          <span className="cyber-code code-three">{"{ }"}</span>
        </div>

        <div className="cyber-caption">
          <span className="cyber-label">SYSTEM ONLINE</span>
          <h3>CODE. CREATE. INNOVATE.</h3>
          <p>Powered by Computer Science</p>
        </div>
      </div>

      {selectedSubmission && (
        <div
          className="submission-modal-overlay"
          onClick={handleClose}
        >
          <div
            className="submission-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="submission-close"
              type="button"
              onClick={handleClose}
            >
              ×
            </button>

            <h2>{selectedSubmission.task}</h2>
            <p>{selectedSubmission.project}</p>

            <div className="submission-modal-details">
              <p>
                <strong>Task Name:</strong> {selectedSubmission.task}
              </p>
              <p>
                <strong>Project:</strong> {selectedSubmission.project}
              </p>
              <p>
                <strong>Status:</strong> {selectedSubmission.status}
              </p>

              {selectedSubmission.status === "Pending" ? (
                <>
                  <h3>Submit Your Work</h3>
                  <p>Select your task file below:</p>

                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.zip,.png,.jpg,.jpeg,.txt,.xlsx,.pptx"
                    onChange={(e) =>
                      setSelectedFile(e.target.files?.[0] || null)
                    }
                  />

                  {selectedFile && (
                    <p>
                      <strong>Selected File:</strong> {selectedFile.name}
                    </p>
                  )}

                  <button
                    type="button"
                    className="submission-done"
                    onClick={handleSubmitWork}
                  >
                    Submit Work
                  </button>
                </>
              ) : (
                <>
                  <p>
                    <strong>Submission Date:</strong>{" "}
                    {selectedSubmission.date}
                  </p>
                  <p>
                    <strong>Team Lead Feedback:</strong>
                  </p>
                  <div className="submission-feedback">
                    {selectedSubmission.feedback}
                    <p>— {selectedSubmission.lead}</p>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              className="submission-done"
              onClick={handleClose}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
