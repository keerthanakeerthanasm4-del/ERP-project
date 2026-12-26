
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

  const handleSubmitWork = async () => {
    if (!selectedFile || !selectedSubmission) {
      alert("Please select a file first.");
      return;
    }

    try {
      const fileData = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("File reading failed"));

        reader.readAsDataURL(selectedFile);
      });

      const updatedSubmissions = submissions.map((item) =>
        item.id === selectedSubmission.id
          ? {
              ...item,
              file: selectedFile.name,
              size: `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`,
              fileData,
              fileType: selectedFile.type,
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

      localStorage.setItem(
        "teamMemberSubmissions",
        JSON.stringify(updatedSubmissions)
      );

      setSubmissions(updatedSubmissions);
      setSelectedSubmission(null);
      setSelectedFile(null);

      alert("Your work has been submitted successfully!");
    } catch (error) {
      alert(
        "Unable to save this file. It may be too large for browser storage. Try a smaller file."
      );
    }
  };

  const handleClose = () => {
    setSelectedSubmission(null);
    setSelectedFile(null);
  };

  const isImage = (item) =>
    item.fileType?.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp)$/i.test(item.file || "");

  const isPDF = (item) =>
    item.fileType === "application/pdf" ||
    /\.pdf$/i.test(item.file || "");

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
                <th>Submission Date</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {submissions.map((item) => (
                <tr key={item.id}>
                  <td>{item.task}</td>
                  <td>{item.date}</td>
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


{/* Small 3D Animated Laptop */}
<div className="laptop-widget">
  <div className="laptop-3d">
    <div className="laptop-screen">
      <div className="laptop-camera"></div>
      <div className="laptop-code">
        <span>01 &lt;/&gt;</span>
        <span>const app = () =&gt; {"{"}</span>
        <span>  return "Hello";</span>
        <span>{"}"}</span>
        <span className="laptop-cursor">_</span>
      </div>
    </div>
    <div className="laptop-base">
      <div className="laptop-trackpad"></div>
    </div>
  </div>
</div>


      {/* VIEW SUBMISSION POPUP */}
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

            <div className="submission-modal-details">
              <p>
                <strong>Task Name:</strong> {selectedSubmission.task}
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

                  {/* SUBMITTED FILE */}
                  <div className="submitted-file-section">
                    <h3>Submitted File</h3>

                    <div className="submitted-file-card">
                      <div className="submitted-file-info">
                        <span className="submitted-file-icon">
                          {isPDF(selectedSubmission)
                            ? "📄"
                            : isImage(selectedSubmission)
                            ? "🖼️"
                            : "📁"}
                        </span>

                        <div>
                          <strong>{selectedSubmission.file}</strong>
                          <p>{selectedSubmission.size}</p>
                        </div>
                      </div>

                      {selectedSubmission.fileData && (
                        <a
                          className="submission-download-btn"
                          href={selectedSubmission.fileData}
                          download={selectedSubmission.file}
                        >
                          Download
                        </a>
                      )}
                    </div>

                    {/* FILE PREVIEW */}
                    <div className="submitted-file-preview">
                      {selectedSubmission.fileData &&
                      isPDF(selectedSubmission) ? (
                        <iframe
                          src={selectedSubmission.fileData}
                          title="Submitted PDF Preview"
                          className="submission-pdf-preview"
                        />
                      ) : selectedSubmission.fileData &&
                        isImage(selectedSubmission) ? (
                        <img
                          src={selectedSubmission.fileData}
                          alt="Submitted file preview"
                          className="submission-image-preview"
                        />
                      ) : selectedSubmission.fileData ? (
                        <div className="submission-no-preview">
                          <span>📁</span>
                          <p>Preview is not available for this file type.</p>
                          <p>Use Download to open the submitted file.</p>
                        </div>
                      ) : (
                        <div className="submission-no-preview">
                          <span>📄</span>
                          <p>File preview is not available for this older demo submission.</p>
                          <p>Upload the file again to enable preview and download.</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* TEAM LEAD FEEDBACK */}
                  <div className="submission-feedback-section">
                    <h3>Team Lead Feedback</h3>

                    <div className="submission-feedback">
                      {selectedSubmission.feedback}
                      <p>— {selectedSubmission.lead}</p>
                    </div>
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
