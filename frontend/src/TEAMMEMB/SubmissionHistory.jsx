import "./SubmissionHistory.css";

export default function SubmissionHistory() {
  return (
    <div className="submission-history-page">
      <h1>Submission History</h1>
      <p>Track your previous task submissions.</p>

      <div className="submission-card">

        <div className="submission-header">
          <h2>My Submissions</h2>
          <span>0 Submissions</span>
        </div>

        <div className="submission-empty">
          <h3>No submissions yet</h3>
          <p>
            Your submitted tasks and their feedback
            will appear here.
          </p>
        </div>

      </div>
    </div>
  );
}